"""
Periodic Capacitated Arc Routing Problem (PCARP) - Modello Matematico MILP & Motore GIS.
Pianificazione integrata della raccolta rifiuti differenziata porta a porta su orizzonte
settimanale (Lunedì - Sabato):
1. Ottimizzazione MILP (PuLP/CBC) dell'assegnazione dei giorni di raccolta (Min-Max
   bilanciamento settimanale tenendo conto sia del PESO in kg sia del VOLUME in m³
   specifico di ciascuna frazione merceologica + compattezza geografica dei settori).
2. Classificazione automatica profili d'utenza da OpenStreetMap (Commerciale/Ristorazione,
   Residenziale Alta Densità, Residenziale Standard, Periferico/Case Sparse).
3. Routing stradale capacitato bidimensionale (Peso kg + Volume m³) su grafo viario reale
   con cammini minimi Dijkstra, Programmazione Dinamica sull'orientamento degli archi,
   Ricerca Locale 2-Opt, gestione Doppio Giro / Scarico Impianto e verifica turno (5h/6h).
"""

from typing import Dict, List, Tuple, Any, Optional
from collections import defaultdict
import math
import heapq

try:
    import pulp
    HAS_PULP = True
except ImportError:
    HAS_PULP = False


DAYS_OF_WEEK = ["Lunedì", "Martedì", "Mercoledì", "Giovedì", "Venerdì", "Sabato"]

# Densità media in cassone compattato (kg/m³) per ciascuna frazione differenziata:
# - Umido/Organico e Vetro saturano tipicamente per PESO (alta densità).
# - Plastica/Metalli e Carta/Cartone saturano tipicamente per VOLUME (bassa densità).
FRACTIONS_SCHEDULE: Dict[str, Dict[str, Any]] = {
    "Lunedì": {
        "fraction": "Organico / Umido",
        "short": "Umido",
        "color": "#10b981",
        "density_kg_m3": 450.0,
    },
    "Martedì": {
        "fraction": "Carta & Cartone",
        "short": "Carta",
        "color": "#38bdf8",
        "density_kg_m3": 210.0,
    },
    "Mercoledì": {
        "fraction": "Plastica & Metalli",
        "short": "Plastica",
        "color": "#fbbf24",
        "density_kg_m3": 115.0,
    },
    "Giovedì": {
        "fraction": "Organico / Umido",
        "short": "Umido",
        "color": "#10b981",
        "density_kg_m3": 450.0,
    },
    "Venerdì": {
        "fraction": "Secco Indifferenziato",
        "short": "Secco",
        "color": "#a855f7",
        "density_kg_m3": 250.0,
    },
    "Sabato": {
        "fraction": "Vetro & Sfalci",
        "short": "Vetro",
        "color": "#06b6d4",
        "density_kg_m3": 580.0,
    },
}

USER_PROFILES: Dict[str, Dict[str, Any]] = {
    "commercial": {
        "label": "Commerciale / Centro",
        "default_freq": 3,
        "demand_mult": 1.25,
    },
    "res_high": {
        "label": "Residenziale Alta Densità",
        "default_freq": 3,
        "demand_mult": 1.15,
    },
    "res_std": {
        "label": "Residenziale Standard",
        "default_freq": 2,
        "demand_mult": 1.00,
    },
    "rural": {
        "label": "Periferico / Case Sparse",
        "default_freq": 1,
        "demand_mult": 0.80,
    },
    "transit": {
        "label": "Raccordo / Solo Transito",
        "default_freq": 0,
        "demand_mult": 0.00,
    },
}

ADMISSIBLE_DAY_PATTERNS: Dict[int, List[List[str]]] = {
    1: [
        ["Lunedì"],
        ["Martedì"],
        ["Mercoledì"],
        ["Giovedì"],
        ["Venerdì"],
        ["Sabato"],
    ],
    2: [
        ["Lunedì", "Giovedì"],
        ["Martedì", "Venerdì"],
        ["Mercoledì", "Sabato"],
        ["Lunedì", "Venerdì"],
        ["Martedì", "Sabato"],
    ],
    3: [
        ["Lunedì", "Mercoledì", "Venerdì"],
        ["Martedì", "Giovedì", "Sabato"],
    ],
    4: [
        ["Lunedì", "Martedì", "Giovedì", "Venerdì"],
        ["Lunedì", "Mercoledì", "Giovedì", "Sabato"],
        ["Martedì", "Mercoledì", "Venerdì", "Sabato"],
    ],
    5: [
        ["Lunedì", "Martedì", "Mercoledì", "Giovedì", "Venerdì"],
        ["Lunedì", "Martedì", "Mercoledì", "Venerdì", "Sabato"],
    ],
    6: [
        ["Lunedì", "Martedì", "Mercoledì", "Giovedì", "Venerdì", "Sabato"],
    ],
}


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Distanza geodetica in km tra due coordinate GPS."""
    r_earth = 6371.0
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lon2 - lon1)
    a = (
        math.sin(dphi / 2.0) ** 2
        + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2.0) ** 2
    )
    return 2.0 * r_earth * math.atan2(math.sqrt(a), math.sqrt(max(0.0, 1.0 - a)))


def euclidean_dist(p1: Tuple[float, float], p2: Tuple[float, float]) -> float:
    return math.sqrt((p1[0] - p2[0]) ** 2 + (p1[1] - p2[1]) ** 2)


def get_default_pcarp_scenario() -> Dict[str, Any]:
    """
    Ritorna lo scenario predefinito per la pianificazione settimanale PCARP
    con un grafo stradale urbano connesso (nodi, raccordi deposito e geometrie
    curvilinee reali) pronto per la visualizzazione GIS e il routing capacitato.
    """
    nodes = [
        {"id": 0, "name": "Cantiere Operativo & Autorimessa Centrale", "lat": 45.6652, "lon": 12.2385},
        {"id": 1, "name": "Porta Santi Quaranta", "lat": 45.6682, "lon": 12.2412},
        {"id": 2, "name": "Incrocio Borgo Cavour / Via Canova", "lat": 45.6685, "lon": 12.2452},
        {"id": 3, "name": "Piazza dei Signori / Calmaggiore", "lat": 45.6662, "lon": 12.2478},
        {"id": 4, "name": "Piazza Duomo / Via Riccati", "lat": 45.6696, "lon": 12.2498},
        {"id": 5, "name": "Porta San Tommaso (Quadrante Nord)", "lat": 45.6725, "lon": 12.2535},
        {"id": 6, "name": "Borgo Mazzini / Viale Burchiellati", "lat": 45.6690, "lon": 12.2555},
        {"id": 7, "name": "Ponte San Martino / Corso del Popolo", "lat": 45.6635, "lon": 12.2472},
        {"id": 8, "name": "Stazione Centrale / Viale Monte Grappa", "lat": 45.6612, "lon": 12.2428},
        {"id": 9, "name": "Porta Carlo Alberto / Quartiere Est", "lat": 45.6648, "lon": 12.2552},
    ]

    streets = [
        {
            "id": "R0",
            "name": "Raccordo Cantiere -> Porta Santi Quaranta",
            "u": 0, "v": 1,
            "lat1": 45.6652, "lon1": 12.2385, "lat2": 45.6682, "lon2": 12.2412,
            "length_km": 0.55, "length_m": 550.0,
            "transit_cost": 5.5, "service_cost": 5.5,
            "demand_kg": 0, "user_type": "transit", "zone_type": "transit",
            "freq_per_week": 0, "days": [],
            "geometry": [[45.6652, 12.2385], [45.6665, 12.2396], [45.6682, 12.2412]],
        },
        {
            "id": "R1",
            "name": "Raccordo Cantiere -> Viale Monte Grappa",
            "u": 0, "v": 8,
            "lat1": 45.6652, "lon1": 12.2385, "lat2": 45.6612, "lon2": 12.2428,
            "length_km": 0.65, "length_m": 650.0,
            "transit_cost": 6.5, "service_cost": 6.5,
            "demand_kg": 0, "user_type": "transit", "zone_type": "transit",
            "freq_per_week": 0, "days": [],
            "geometry": [[45.6652, 12.2385], [45.6630, 12.2402], [45.6612, 12.2428]],
        },
        {
            "id": "S1",
            "name": "Borgo Cavour (Asse Storico)",
            "u": 1, "v": 2,
            "lat1": 45.6682, "lon1": 12.2412, "lat2": 45.6685, "lon2": 12.2452,
            "length_km": 0.85, "length_m": 850.0,
            "transit_cost": 8.5, "service_cost": 15.3,
            "demand_kg": 1450, "user_type": "res_high", "zone_type": "res_high",
            "freq_per_week": 3, "days": ["Lunedì", "Mercoledì", "Venerdì"],
            "geometry": [[45.6682, 12.2412], [45.6683, 12.2432], [45.6685, 12.2452]],
        },
        {
            "id": "S2",
            "name": "Via Canova & Calmaggiore (Negozi & Ristorazione)",
            "u": 2, "v": 3,
            "lat1": 45.6685, "lon1": 12.2452, "lat2": 45.6662, "lon2": 12.2478,
            "length_km": 0.95, "length_m": 950.0,
            "transit_cost": 9.5, "service_cost": 17.1,
            "demand_kg": 1850, "user_type": "commercial", "zone_type": "commercial",
            "freq_per_week": 3, "days": ["Lunedì", "Mercoledì", "Venerdì"],
            "geometry": [[45.6685, 12.2452], [45.6675, 12.2466], [45.6662, 12.2478]],
        },
        {
            "id": "S3",
            "name": "Via Riccati & Quartiere Duomo",
            "u": 2, "v": 4,
            "lat1": 45.6685, "lon1": 12.2452, "lat2": 45.6696, "lon2": 12.2498,
            "length_km": 0.80, "length_m": 800.0,
            "transit_cost": 8.0, "service_cost": 14.4,
            "demand_kg": 1350, "user_type": "res_std", "zone_type": "res_std",
            "freq_per_week": 2, "days": ["Martedì", "Giovedì"],
            "geometry": [[45.6685, 12.2452], [45.6691, 12.2475], [45.6696, 12.2498]],
        },
        {
            "id": "S4",
            "name": "Via Fra' Giocondo (Quadrante Nord)",
            "u": 4, "v": 5,
            "lat1": 45.6696, "lon1": 12.2498, "lat2": 45.6725, "lon2": 12.2535,
            "length_km": 1.15, "length_m": 1150.0,
            "transit_cost": 11.5, "service_cost": 20.7,
            "demand_kg": 1600, "user_type": "res_std", "zone_type": "res_std",
            "freq_per_week": 2, "days": ["Lunedì", "Giovedì"],
            "geometry": [[45.6696, 12.2498], [45.6710, 12.2515], [45.6725, 12.2535]],
        },
        {
            "id": "S5",
            "name": "Borgo Mazzini & Viale Burchiellati",
            "u": 5, "v": 6,
            "lat1": 45.6725, "lon1": 12.2535, "lat2": 45.6690, "lon2": 12.2555,
            "length_km": 1.05, "length_m": 1050.0,
            "transit_cost": 10.5, "service_cost": 18.9,
            "demand_kg": 1500, "user_type": "res_high", "zone_type": "res_high",
            "freq_per_week": 3, "days": ["Martedì", "Giovedì", "Sabato"],
            "geometry": [[45.6725, 12.2535], [45.6708, 12.2548], [45.6690, 12.2555]],
        },
        {
            "id": "S6",
            "name": "Via San Nicolò & Corso del Popolo",
            "u": 3, "v": 7,
            "lat1": 45.6662, "lon1": 12.2478, "lat2": 45.6635, "lon2": 12.2472,
            "length_km": 0.90, "length_m": 900.0,
            "transit_cost": 9.0, "service_cost": 16.2,
            "demand_kg": 1950, "user_type": "commercial", "zone_type": "commercial",
            "freq_per_week": 3, "days": ["Martedì", "Giovedì", "Sabato"],
            "geometry": [[45.6662, 12.2478], [45.6648, 12.2475], [45.6635, 12.2472]],
        },
        {
            "id": "S7",
            "name": "Via Roma & Piazzale Stazione",
            "u": 7, "v": 8,
            "lat1": 45.6635, "lon1": 12.2472, "lat2": 45.6612, "lon2": 12.2428,
            "length_km": 1.10, "length_m": 1100.0,
            "transit_cost": 11.0, "service_cost": 19.8,
            "demand_kg": 1750, "user_type": "commercial", "zone_type": "commercial",
            "freq_per_week": 3, "days": ["Lunedì", "Mercoledì", "Venerdì"],
            "geometry": [[45.6635, 12.2472], [45.6621, 12.2452], [45.6612, 12.2428]],
        },
        {
            "id": "S8",
            "name": "Viale Fratelli Cairoli (Circonvallazione Ovest)",
            "u": 1, "v": 8,
            "lat1": 45.6682, "lon1": 12.2412, "lat2": 45.6612, "lon2": 12.2428,
            "length_km": 1.35, "length_m": 1350.0,
            "transit_cost": 13.5, "service_cost": 24.3,
            "demand_kg": 1400, "user_type": "res_std", "zone_type": "res_std",
            "freq_per_week": 2, "days": ["Martedì", "Venerdì"],
            "geometry": [[45.6682, 12.2412], [45.6650, 12.2410], [45.6628, 12.2416], [45.6612, 12.2428]],
        },
        {
            "id": "S9",
            "name": "Riviera Santa Margherita & Quartiere Est",
            "u": 7, "v": 9,
            "lat1": 45.6635, "lon1": 12.2472, "lat2": 45.6648, "lon2": 12.2552,
            "length_km": 1.25, "length_m": 1250.0,
            "transit_cost": 12.5, "service_cost": 22.5,
            "demand_kg": 1550, "user_type": "res_std", "zone_type": "res_std",
            "freq_per_week": 2, "days": ["Mercoledì", "Sabato"],
            "geometry": [[45.6635, 12.2472], [45.6638, 12.2512], [45.6648, 12.2552]],
        },
        {
            "id": "S10",
            "name": "Viale Nino Bixio (Residenziale Est)",
            "u": 6, "v": 9,
            "lat1": 45.6690, "lon1": 12.2555, "lat2": 45.6648, "lon2": 12.2552,
            "length_km": 0.95, "length_m": 950.0,
            "transit_cost": 9.5, "service_cost": 17.1,
            "demand_kg": 1200, "user_type": "rural", "zone_type": "other",
            "freq_per_week": 2, "days": ["Mercoledì", "Sabato"],
            "geometry": [[45.6690, 12.2555], [45.6668, 12.2558], [45.6648, 12.2552]],
        },
        {
            "id": "T1",
            "name": "Bretella Piazza Duomo -> Piazza dei Signori",
            "u": 4, "v": 3,
            "lat1": 45.6696, "lon1": 12.2498, "lat2": 45.6662, "lon2": 12.2478,
            "length_km": 0.45, "length_m": 450.0,
            "transit_cost": 4.5, "service_cost": 4.5,
            "demand_kg": 0, "user_type": "transit", "zone_type": "transit",
            "freq_per_week": 0, "days": [],
            "geometry": [[45.6696, 12.2498], [45.6679, 12.2488], [45.6662, 12.2478]],
        },
        {
            "id": "T2",
            "name": "Bretella Piazza Duomo -> Borgo Mazzini",
            "u": 4, "v": 6,
            "lat1": 45.6696, "lon1": 12.2498, "lat2": 45.6690, "lon2": 12.2555,
            "length_km": 0.50, "length_m": 500.0,
            "transit_cost": 5.0, "service_cost": 5.0,
            "demand_kg": 0, "user_type": "transit", "zone_type": "transit",
            "freq_per_week": 0, "days": [],
            "geometry": [[45.6696, 12.2498], [45.6693, 12.2528], [45.6690, 12.2555]],
        },
    ]

    return {
        "name": "Calendario Settimanale Raccolta Differenziata Multi-Periodo (Treviso)",
        "place_name": "Treviso Centro",
        "depot_node": 0,
        "depot": {
            "id": 0,
            "name": "Cantiere Operativo & Autorimessa Centrale",
            "lat": 45.6652,
            "lon": 12.2385,
            "address": "Viale della Serenissima, Treviso",
        },
        "depot_info": {
            "exact_lat": 45.6652,
            "exact_lon": 12.2385,
            "address": "Cantiere Operativo & Autorimessa Centrale",
            "road_corridor_coords": [],
        },
        "days": list(DAYS_OF_WEEK),
        "fractions_schedule": {k: dict(v) for k, v in FRACTIONS_SCHEDULE.items()},
        "nodes": nodes,
        "vehicles": [
            {
                "name": "Compattatore_Settimanale_1",
                "capacity_kg": 4000,
                "volume_m3": 16.0,
                "fixed_cost": 120.0,
                "cost_per_km": 1.40,
                "max_shift_hours": 6.0,
                "description": "Compattatore 2 assi posteriore 4.0t / 16m³",
            },
            {
                "name": "Compattatore_Settimanale_2",
                "capacity_kg": 4000,
                "volume_m3": 16.0,
                "fixed_cost": 120.0,
                "cost_per_km": 1.40,
                "max_shift_hours": 6.0,
                "description": "Compattatore 2 assi posteriore 4.0t / 16m³",
            },
        ],
        "streets": streets,
    }


def infer_user_profile_from_street(street: Dict[str, Any]) -> Tuple[str, int]:
    """
    Classifica automaticamente il profilo d'utenza (Commerciale, Residenziale Alta Densità,
    Residenziale Standard, Periferico, Transito) e la frequenza settimanale a partire
    dai tag OpenStreetMap (zone_type, nome via, domanda).
    """
    demand = float(street.get("demand_kg", 0) or 0)
    z_type = str(street.get("zone_type") or street.get("user_type") or "").strip().lower()
    name_low = str(street.get("name") or "").strip().lower()

    if demand <= 0 or z_type == "transit" or str(street.get("id")) == "R0":
        return "transit", 0

    if z_type == "commercial" or any(
        kw in name_low for kw in ("corso", "piazza", "piazzale", "mercato", "galleria", "stazione", "calmaggiore")
    ):
        return "commercial", 3

    if z_type == "res_high" or any(kw in name_low for kw in ("viale", "borgo", "riviera")):
        return "res_high", 3

    if z_type in ("rural", "other") or any(
        kw in name_low for kw in ("vicolo", "strada comunale", "località", "case ", "colle", "via vecchia")
    ):
        return "rural", 1

    return "res_std", 2


def optimize_pcarp_calendar(
    streets: List[Dict[str, Any]],
    vehicles: List[Dict[str, Any]],
    depot: Optional[Dict[str, Any]] = None,
    fractions_schedule: Optional[Dict[str, Any]] = None,
    respect_manual_locks: bool = True,
) -> Dict[str, Any]:
    """
    Risolve il problema MILP di assegnazione ottima dei pattern settimanali di raccolta
    (Periodic Assignment Phase del PCARP):
    - Rispetta la frequenza richiesta f_e (1, 2, 3, 4 o 6 passaggi/settimana) di ciascuna via.
    - Minimizza il picco giornaliero Min-Max in 'equivalenti-compattatore', tenendo conto
      contemporaneamente della portata in PESO (kg) e della capienza in VOLUME (m³) dettata
      dalla densità merceologica del giorno (es. Plastica 115 kg/m³ vs Umido 450 kg/m³).
    - Favorisce la compattezza territoriale giornaliera assegnando lo stesso pattern di giorni
      alle vie appartenenti allo stesso quadrante geografico rispetto al deposito.
    """
    frac_sched = fractions_schedule or FRACTIONS_SCHEDULE
    dep_lat = float((depot or {}).get("lat", 45.667))
    dep_lon = float((depot or {}).get("lon", 12.245))

    active_vehs = vehicles if vehicles else [{"capacity_kg": 4000, "volume_m3": 16.0}]
    avg_cap_kg = max(500.0, sum(float(v.get("capacity_kg", v.get("capacity", 4000))) for v in active_vehs) / len(active_vehs))
    avg_cap_m3 = max(
        2.0,
        sum(
            float(v.get("volume_m3") or round(float(v.get("capacity_kg", v.get("capacity", 4000))) / 250.0, 1))
            for v in active_vehs
        ) / len(active_vehs),
    )

    def truck_equiv(kg_val: float, day_name: str) -> float:
        dens = max(40.0, float((frac_sched.get(day_name) or {}).get("density_kg_m3", 250.0)))
        vol_m3 = kg_val / dens
        return max(kg_val / avg_cap_kg, vol_m3 / avg_cap_m3)

    fixed_day_load = {d: 0.0 for d in DAYS_OF_WEEK}
    unlocked_items: List[Dict[str, Any]] = []

    for idx, st in enumerate(streets):
        q = float(st.get("demand_kg", 0) or 0)
        u_type = str(st.get("user_type") or st.get("zone_type") or "")
        if q <= 0 or u_type == "transit" or str(st.get("id")) == "R0":
            st["days"] = []
            st["freq_per_week"] = 0
            continue

        cur_days = [d for d in (st.get("days") or []) if d in DAYS_OF_WEEK]
        raw_freq = int(st.get("freq_per_week") or len(cur_days) or 2)
        if raw_freq not in ADMISSIBLE_DAY_PATTERNS:
            raw_freq = min(ADMISSIBLE_DAY_PATTERNS.keys(), key=lambda k: abs(k - raw_freq))
        st["freq_per_week"] = raw_freq

        if respect_manual_locks and st.get("manual_days") and len(cur_days) > 0:
            st["days"] = cur_days
            for d in cur_days:
                fixed_day_load[d] += truck_equiv(q, d)
            continue

        # Centroide della via e settore angolare (0..5) attorno al deposito per compattezza spaziale
        geom = st.get("geometry")
        if geom and isinstance(geom, list) and len(geom) >= 2:
            clat = (float(geom[0][0]) + float(geom[-1][0])) / 2.0
            clon = (float(geom[0][1]) + float(geom[-1][1])) / 2.0
        else:
            clat = (float(st.get("lat1", dep_lat)) + float(st.get("lat2", dep_lat))) / 2.0
            clon = (float(st.get("lon1", dep_lon)) + float(st.get("lon2", dep_lon))) / 2.0

        angle = math.atan2(clat - dep_lat, clon - dep_lon)  # [-pi, pi]
        sector = int(((angle + math.pi) / (2.0 * math.pi)) * 6.0) % 6
        unlocked_items.append({
            "street_idx": idx,
            "demand_kg": q,
            "freq": raw_freq,
            "sector": sector,
            "clat": clat,
            "clon": clon,
        })

    if not unlocked_items:
        return {"optimized_streets": 0, "daily_truck_equiv": fixed_day_load, "method": "LOCKED"}

    # Raggruppa per quartieri/zone contigue sul grafo (vie che condividono incroci o vicine < 250m)
    # così vie adiacenti vengono servite negli stessi giorni (veri settori "Zona A / Zona B") riducendo i km a vuoto!
    groups: List[Dict[str, Any]] = []
    if len(unlocked_items) <= 20:
        for it in unlocked_items:
            groups.append({
                "freq": it["freq"],
                "sector": it["sector"],
                "demand_kg": it["demand_kg"],
                "street_indices": [it["street_idx"]],
            })
    else:
        by_freq: Dict[int, List[Dict[str, Any]]] = defaultdict(list)
        for it in unlocked_items:
            by_freq[it["freq"]].append(it)

        target_zone_kg = max(avg_cap_kg * 0.75, sum(x["demand_kg"] for x in unlocked_items) / 18.0)
        for freq, items in by_freq.items():
            rem_pool = list(items)
            # Ordina per angolo polare così i semi partono ordinatamente per quadrante
            rem_pool.sort(key=lambda x: math.atan2(x["clat"] - dep_lat, x["clon"] - dep_lon))
            while rem_pool:
                seed = rem_pool.pop(0)
                cluster_indices = [seed["street_idx"]]
                cluster_q = seed["demand_kg"]
                c_lat, c_lon = seed["clat"], seed["clon"]

                while rem_pool and cluster_q < target_zone_kg:
                    # Trova la via più vicina al baricentro attuale della micro-zona
                    nearest_i = min(
                        range(len(rem_pool)),
                        key=lambda idx_p: (rem_pool[idx_p]["clat"] - c_lat) ** 2 + (rem_pool[idx_p]["clon"] - c_lon) ** 2,
                    )
                    cand = rem_pool[nearest_i]
                    if cluster_q + cand["demand_kg"] > target_zone_kg * 1.35 and len(cluster_indices) >= 2:
                        break
                    rem_pool.pop(nearest_i)
                    n_prev = len(cluster_indices)
                    c_lat = (c_lat * n_prev + cand["clat"]) / (n_prev + 1)
                    c_lon = (c_lon * n_prev + cand["clon"]) / (n_prev + 1)
                    cluster_indices.append(cand["street_idx"])
                    cluster_q += cand["demand_kg"]

                ang = math.atan2(c_lat - dep_lat, c_lon - dep_lon)
                sec = int(((ang + math.pi) / (2.0 * math.pi)) * 6.0) % 6
                groups.append({
                    "freq": freq,
                    "sector": sec,
                    "demand_kg": cluster_q,
                    "street_indices": cluster_indices,
                })

    solved_by_milp = False
    if HAS_PULP:
        try:
            prob = pulp.LpProblem("PCARP_Calendar_MinMax", pulp.LpMinimize)
            y_vars: Dict[Tuple[int, int], Any] = {}

            for g_idx, g in enumerate(groups):
                patterns = ADMISSIBLE_DAY_PATTERNS[g["freq"]]
                for p_idx in range(len(patterns)):
                    y_vars[(g_idx, p_idx)] = pulp.LpVariable(f"y_{g_idx}_{p_idx}", cat=pulp.LpBinary)
                prob += (
                    pulp.lpSum(y_vars[(g_idx, p_idx)] for p_idx in range(len(patterns))) == 1,
                    f"Assign_Group_{g_idx}",
                )

            u_max = pulp.LpVariable("U_max", lowBound=0.0, cat=pulp.LpContinuous)
            u_min = pulp.LpVariable("U_min", lowBound=0.0, cat=pulp.LpContinuous)
            day_loads_expr = {}

            for d in DAYS_OF_WEEK:
                expr = fixed_day_load[d] + pulp.lpSum(
                    truck_equiv(g["demand_kg"], d) * y_vars[(g_idx, p_idx)]
                    for g_idx, g in enumerate(groups)
                    for p_idx, pat in enumerate(ADMISSIBLE_DAY_PATTERNS[g["freq"]])
                    if d in pat
                )
                day_loads_expr[d] = expr
                prob += (u_max >= expr, f"MaxLoad_{d}")
                prob += (u_min <= expr, f"MinLoad_{d}")

            # Lieve preferenza di coerenza spaziale: quadrante 'sector' preferisce pattern allineato
            spatial_penalty = pulp.lpSum(
                (0.035 if (p_idx != (g["sector"] % len(ADMISSIBLE_DAY_PATTERNS[g["freq"]]))) else 0.0)
                * y_vars[(g_idx, p_idx)]
                for g_idx, g in enumerate(groups)
                for p_idx in range(len(ADMISSIBLE_DAY_PATTERNS[g["freq"]]))
            )

            prob += 100.0 * u_max + 35.0 * (u_max - u_min) + spatial_penalty
            solver = pulp.PULP_CBC_CMD(msg=False, timeLimit=1.8, gapRel=0.04)
            prob.solve(solver)

            if prob.status == pulp.LpStatusOptimal or (prob.objective is not None and pulp.value(u_max) is not None):
                for g_idx, g in enumerate(groups):
                    patterns = ADMISSIBLE_DAY_PATTERNS[g["freq"]]
                    chosen_pat = patterns[0]
                    best_val = -1.0
                    for p_idx, pat in enumerate(patterns):
                        val = pulp.value(y_vars[(g_idx, p_idx)]) or 0.0
                        if val > best_val:
                            best_val = val
                            chosen_pat = pat
                    for s_idx in g["street_indices"]:
                        streets[s_idx]["days"] = list(chosen_pat)
                        streets[s_idx]["manual_days"] = False
                solved_by_milp = True
        except Exception as e:
            print(f"[PCARP MILP Calendar] Fallback greedy attivato: {e}")

    if not solved_by_milp:
        # Fallback greedy Min-Max deterministico ordinato per carico decrescente
        cur_load = dict(fixed_day_load)
        for g in sorted(groups, key=lambda x: -x["demand_kg"]):
            patterns = ADMISSIBLE_DAY_PATTERNS[g["freq"]]
            best_pat = patterns[0]
            best_score = float("inf")
            for p_idx, pat in enumerate(patterns):
                sim_peaks = []
                for d in DAYS_OF_WEEK:
                    add_v = truck_equiv(g["demand_kg"], d) if d in pat else 0.0
                    sim_peaks.append(cur_load[d] + add_v)
                score = max(sim_peaks) * 100.0 + (max(sim_peaks) - min(sim_peaks)) * 30.0
                if p_idx != (g["sector"] % len(patterns)):
                    score += 0.03
                if score < best_score:
                    best_score = score
                    best_pat = pat
            for d in best_pat:
                cur_load[d] += truck_equiv(g["demand_kg"], d)
            for s_idx in g["street_indices"]:
                streets[s_idx]["days"] = list(best_pat)
                streets[s_idx]["manual_days"] = False

    final_load = {d: 0.0 for d in DAYS_OF_WEEK}
    for st in streets:
        q = float(st.get("demand_kg", 0) or 0)
        if q > 0:
            for d in st.get("days", []):
                if d in final_load:
                    final_load[d] += round(truck_equiv(q, d), 3)

    return {
        "optimized_streets": len(unlocked_items),
        "daily_truck_equiv": {k: round(v, 2) for k, v in final_load.items()},
        "method": "MILP_CBC" if solved_by_milp else "GREEDY_MINMAX",
    }


def apply_user_profiles_to_streets(
    streets: List[Dict[str, Any]],
    vehicles: List[Dict[str, Any]],
    depot: Optional[Dict[str, Any]] = None,
    fractions_schedule: Optional[Dict[str, Any]] = None,
    reset_manual: bool = True,
) -> Dict[str, Any]:
    """
    Applica i profili d'utenza (Commerciale 3gg, Residenziale Alta Densità 3gg,
    Residenziale Standard 2gg, Periferico 1g) a tutte le vie e ricalcola il calendario ottimo.
    """
    counts = defaultdict(int)
    for st in streets:
        q = float(st.get("demand_kg", 0) or 0)
        if q <= 0 or str(st.get("id")) == "R0" or st.get("zone_type") == "transit" or st.get("user_type") == "transit":
            st["user_type"] = "transit"
            st["freq_per_week"] = 0
            st["days"] = []
            counts["transit"] += 1
            continue

        # Se l'utente aveva già scelto un user_type valido lo mantiene, altrimenti lo deduce da OSM
        existing_ut = str(st.get("user_type") or "").strip().lower()
        if existing_ut in USER_PROFILES and existing_ut != "transit":
            u_type = existing_ut
            freq = USER_PROFILES[u_type]["default_freq"]
        else:
            u_type, freq = infer_user_profile_from_street(st)

        st["user_type"] = u_type
        st["freq_per_week"] = freq
        if reset_manual:
            st["manual_days"] = False
        counts[u_type] += 1

    cal_info = optimize_pcarp_calendar(
        streets=streets,
        vehicles=vehicles,
        depot=depot,
        fractions_schedule=fractions_schedule,
        respect_manual_locks=not reset_manual,
    )
    return {"profile_counts": dict(counts), "calendar_optimization": cal_info}


def convert_carp_osm_to_pcarp_config(
    carp_cfg: Dict[str, Any],
    existing_vehicles: Optional[List[Dict[str, Any]]] = None,
    auto_optimize_days: bool = True,
) -> Dict[str, Any]:
    """
    Converte una rete stradale comunale importata da OpenStreetMap (formato CARP)
    in uno scenario completo PCARP multi-giorno con:
    - Nodi reali, raccordi deposito (R0) e geometrie curvilinee OpenStreetMap.
    - Classificazione automatica profili d'utenza (Commerciale, Alta Densità, Standard, Periferico).
    - Dimensionamento coerente della flotta (portata kg + volume m³).
    - Ottimizzazione MILP immediata del calendario settimanale Lunedì-Sabato.
    """
    place_name = carp_cfg.get("place_name") or carp_cfg.get("name") or "Comune OpenStreetMap"
    nodes = list(carp_cfg.get("nodes") or [])
    node_lookup = {int(n["id"]): n for n in nodes if "id" in n}
    depot_node = int(carp_cfg.get("depot_node", 0))
    dep_info = dict(carp_cfg.get("depot_info") or {})

    dep_node_obj = node_lookup.get(depot_node, nodes[0] if nodes else {"lat": 45.667, "lon": 12.245, "name": "Deposito"})
    dep_lat = float(dep_info.get("exact_lat") or dep_node_obj.get("lat", 45.667))
    dep_lon = float(dep_info.get("exact_lon") or dep_node_obj.get("lon", 12.245))
    dep_addr = dep_info.get("address") or dep_node_obj.get("name") or f"Cantiere Deposito {place_name}"

    pcarp_streets: List[Dict[str, Any]] = []
    for idx, s in enumerate(carp_cfg.get("streets") or []):
        u = int(s["u"]) if s.get("u") is not None else None
        v = int(s["v"]) if s.get("v") is not None else None
        geom = s.get("geometry")
        if geom and isinstance(geom, list) and len(geom) >= 2:
            lat1, lon1 = float(geom[0][0]), float(geom[0][1])
            lat2, lon2 = float(geom[-1][0]), float(geom[-1][1])
        elif u in node_lookup and v in node_lookup:
            lat1, lon1 = float(node_lookup[u]["lat"]), float(node_lookup[u]["lon"])
            lat2, lon2 = float(node_lookup[v]["lat"]), float(node_lookup[v]["lon"])
            geom = [[lat1, lon1], [lat2, lon2]]
        else:
            lat1 = float(s.get("lat1", dep_lat))
            lon1 = float(s.get("lon1", dep_lon))
            lat2 = float(s.get("lat2", dep_lat + 0.002))
            lon2 = float(s.get("lon2", dep_lon + 0.002))
            geom = [[lat1, lon1], [lat2, lon2]]

        length_m = float(s.get("length_m") or (float(s.get("length_km", 0.25)) * 1000.0))
        length_km = round(max(0.02, length_m / 1000.0), 3)
        demand_kg = round(float(s.get("demand_kg", 0) or 0), 1)
        u_type, freq = infer_user_profile_from_street(s)

        pcarp_streets.append({
            "id": s.get("id", f"S{idx + 1}"),
            "name": s.get("name", f"Via Comunale {idx + 1}"),
            "u": u,
            "v": v,
            "lat1": round(lat1, 6),
            "lon1": round(lon1, 6),
            "lat2": round(lat2, 6),
            "lon2": round(lon2, 6),
            "length_m": round(length_m, 1),
            "length_km": length_km,
            "transit_cost": float(s.get("transit_cost", round(length_m / 100.0, 2))),
            "service_cost": float(s.get("service_cost", round((length_m / 100.0) * 1.8, 2))),
            "demand_kg": demand_kg,
            "zone_type": s.get("zone_type", u_type),
            "user_type": u_type,
            "freq_per_week": freq,
            "days": [] if u_type == "transit" else list(ADMISSIBLE_DAY_PATTERNS.get(freq, [["Lunedì", "Giovedì"]])[0]),
            "manual_days": False,
            "description": s.get("description", ""),
            "geometry": geom,
        })

    # Prepara flotta veicoli con portata kg e volume m³
    raw_vehs = existing_vehicles or carp_cfg.get("vehicles") or []
    vehicles: List[Dict[str, Any]] = []
    for v_idx, v in enumerate(raw_vehs):
        cap_kg = float(v.get("capacity_kg", v.get("capacity", 4500)))
        vol_m3 = float(v.get("volume_m3") or round(cap_kg / 250.0, 1))
        vehicles.append({
            "name": v.get("name", f"Compattatore_{v_idx + 1}"),
            "capacity_kg": cap_kg,
            "volume_m3": vol_m3,
            "fixed_cost": float(v.get("fixed_cost", 125.0)),
            "cost_per_km": float(v.get("cost_per_km", 1.35)),
            "max_shift_hours": float(v.get("max_shift_hours", 6.0)),
            "description": v.get("description", f"Compattatore {cap_kg/1000:.1f}t / {vol_m3:.0f}m³"),
        })

    if not vehicles:
        vehicles = get_default_pcarp_scenario()["vehicles"]

    # Dimensiona la flotta giornaliera PCARP sul fabbisogno medio giornaliero (non sull'intero comune in 1 giorno!)
    total_street_events_kg = sum(float(s["demand_kg"]) * int(s["freq_per_week"]) for s in pcarp_streets if s["demand_kg"] > 0)
    avg_daily_kg = total_street_events_kg / 6.0
    single_veh_cap = max(1500.0, float(vehicles[0]["capacity_kg"]))
    # Considera fattore volumetrico medio (~1.30x rispetto al solo peso per frazioni leggere come Plastica/Carta)
    recommended_trucks = max(2, int(math.ceil((avg_daily_kg * 1.30) / single_veh_cap)))
    recommended_trucks = min(14, recommended_trucks)

    if existing_vehicles is None and len(vehicles) > recommended_trucks + 1:
        vehicles = vehicles[:recommended_trucks]

    while len(vehicles) < recommended_trucks:
        n_idx = len(vehicles) + 1
        base_v = vehicles[0]
        vehicles.append({
            "name": f"Compattatore_{n_idx}",
            "capacity_kg": float(base_v["capacity_kg"]),
            "volume_m3": float(base_v["volume_m3"]),
            "fixed_cost": float(base_v["fixed_cost"]),
            "cost_per_km": float(base_v["cost_per_km"]),
            "max_shift_hours": float(base_v.get("max_shift_hours", 6.0)),
            "description": base_v.get("description", "Compattatore RSU"),
        })

    depot_obj = {
        "id": depot_node,
        "name": f"Cantiere Deposito ({place_name})",
        "lat": round(dep_lat, 6),
        "lon": round(dep_lon, 6),
        "address": dep_addr,
    }

    if auto_optimize_days:
        optimize_pcarp_calendar(
            streets=pcarp_streets,
            vehicles=vehicles,
            depot=depot_obj,
            fractions_schedule=FRACTIONS_SCHEDULE,
            respect_manual_locks=False,
        )

    return {
        "name": f"Calendario Settimanale PCARP — {place_name}",
        "place_name": place_name,
        "depot_node": depot_node,
        "depot": depot_obj,
        "depot_info": dep_info,
        "days": list(DAYS_OF_WEEK),
        "fractions_schedule": {k: dict(v) for k, v in FRACTIONS_SCHEDULE.items()},
        "nodes": nodes,
        "vehicles": vehicles,
        "streets": pcarp_streets,
    }


# =============================================================================
# GRAFO STRADALE, CAMMINI MINIMI DIJKSTRA E ROUTING CAPACITATO 2D + 2-OPT + DP
# =============================================================================

def _build_road_graph_structure(
    depot: Dict[str, Any],
    streets: List[Dict[str, Any]],
    nodes: Optional[List[Dict[str, Any]]] = None,
    depot_node: int = 0,
    depot_info: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    """
    Costruisce il grafo stradale non orientato connesso, agganciando automaticamente
    eventuali nuove vie inserite manualmente dall'utente (+ Aggiungi Via) agli incroci
    esistenti più vicini e garantendo la raggiungibilità dal deposito.
    """
    dep_lat = float((depot or {}).get("lat", (depot_info or {}).get("exact_lat", 45.667)))
    dep_lon = float((depot or {}).get("lon", (depot_info or {}).get("exact_lon", 12.245)))

    node_coords: Dict[int, Tuple[float, float]] = {}
    if nodes:
        for n in nodes:
            if n.get("id") is not None and n.get("lat") is not None and n.get("lon") is not None:
                node_coords[int(n["id"])] = (float(n["lat"]), float(n["lon"]))

    if depot_node not in node_coords:
        node_coords[depot_node] = (dep_lat, dep_lon)

    next_auto_node = (max(node_coords.keys()) + 1) if node_coords else 1

    def find_or_create_node(lat: float, lon: float, snap_km: float = 0.035) -> int:
        nonlocal next_auto_node
        best_nid = None
        best_d = snap_km
        for nid, (nlat, nlon) in node_coords.items():
            d = haversine_km(lat, lon, nlat, nlon)
            if d <= best_d:
                best_d = d
                best_nid = nid
        if best_nid is not None:
            return best_nid
        nid = next_auto_node
        next_auto_node += 1
        node_coords[nid] = (lat, lon)
        return nid

    adj: Dict[int, Dict[int, float]] = defaultdict(dict)
    edge_geoms: Dict[Tuple[int, int], List[List[float]]] = {}
    edge_names: Dict[Tuple[int, int], str] = {}
    resolved_streets: List[Dict[str, Any]] = []

    corridor_coords = (depot_info or {}).get("road_corridor_coords") or []

    for idx, st in enumerate(streets):
        u_raw = st.get("u")
        v_raw = st.get("v")
        geom = st.get("geometry")

        if geom and isinstance(geom, list) and len(geom) >= 2:
            lat1, lon1 = float(geom[0][0]), float(geom[0][1])
            lat2, lon2 = float(geom[-1][0]), float(geom[-1][1])
        else:
            lat1 = float(st.get("lat1", dep_lat))
            lon1 = float(st.get("lon1", dep_lon))
            lat2 = float(st.get("lat2", lat1 + 0.002))
            lon2 = float(st.get("lon2", lon1 + 0.002))
            geom = [[lat1, lon1], [lat2, lon2]]

        if u_raw is not None and v_raw is not None and int(u_raw) in node_coords and int(v_raw) in node_coords:
            u = int(u_raw)
            v = int(v_raw)
        else:
            u = find_or_create_node(lat1, lon1)
            v = find_or_create_node(lat2, lon2)
            if u == v:
                v = next_auto_node
                next_auto_node += 1
                node_coords[v] = (lat2, lon2)

        # Lunghezza reale della via in km
        if st.get("length_km") is not None and float(st.get("length_km", 0)) > 0:
            len_km = float(st["length_km"])
        elif st.get("length_m") is not None and float(st.get("length_m", 0)) > 0:
            len_km = float(st["length_m"]) / 1000.0
        else:
            len_km = max(0.05, haversine_km(lat1, lon1, lat2, lon2) * 1.2)

        # Allinea l'orientamento di geom con (u -> v)
        u_pt = node_coords[u]
        d_start = haversine_km(u_pt[0], u_pt[1], float(geom[0][0]), float(geom[0][1]))
        d_end = haversine_km(u_pt[0], u_pt[1], float(geom[-1][0]), float(geom[-1][1]))
        geom_uv = [list(map(float, pt)) for pt in (geom if d_start <= d_end else reversed(geom))]

        if str(st.get("id")) == "R0" and len(corridor_coords) >= 2:
            d_c0 = haversine_km(u_pt[0], u_pt[1], float(corridor_coords[0][0]), float(corridor_coords[0][1]))
            d_c1 = haversine_km(u_pt[0], u_pt[1], float(corridor_coords[-1][0]), float(corridor_coords[-1][1]))
            geom_uv = [list(map(float, pt)) for pt in (corridor_coords if d_c0 <= d_c1 else reversed(corridor_coords))]

        prev_best = adj[u].get(v, float("inf"))
        if len_km < prev_best:
            adj[u][v] = len_km
            adj[v][u] = len_km
            edge_geoms[(u, v)] = geom_uv
            edge_geoms[(v, u)] = list(reversed(geom_uv))
            edge_names[(u, v)] = st.get("name", f"Tratta {u}-{v}")
            edge_names[(v, u)] = st.get("name", f"Tratta {v}-{u}")

        st_copy = dict(st)
        st_copy["_u"] = u
        st_copy["_v"] = v
        st_copy["_len_km"] = round(len_km, 3)
        st_copy["_geom_uv"] = geom_uv
        st_copy["lat1"], st_copy["lon1"] = round(geom_uv[0][0], 6), round(geom_uv[0][1], 6)
        st_copy["lat2"], st_copy["lon2"] = round(geom_uv[-1][0], 6), round(geom_uv[-1][1], 6)
        resolved_streets.append(st_copy)

    # Garantisce che tutte le componenti connesse (es. vie manuali aggiunte fuori maglia) siano collegate al deposito
    all_nids = set(node_coords.keys())
    visited = set()

    def bfs_comp(start_n: int) -> set:
        comp = {start_n}
        queue = [start_n]
        while queue:
            cur = queue.pop()
            for nb in adj.get(cur, {}):
                if nb not in comp:
                    comp.add(nb)
                    queue.append(nb)
        return comp

    main_comp = bfs_comp(depot_node)
    visited |= main_comp

    while len(main_comp) < len(all_nids):
        rem = all_nids - main_comp
        # Trova la coppia (n_main, n_other) più vicina geograficamente
        best_pair = None
        best_dist = float("inf")
        for nm in main_comp:
            lat_m, lon_m = node_coords[nm]
            for nr in rem:
                lat_r, lon_r = node_coords[nr]
                d = haversine_km(lat_m, lon_m, lat_r, lon_r)
                if d < best_dist:
                    best_dist = d
                    best_pair = (nm, nr)
        if best_pair is None:
            break
        nm, nr = best_pair
        road_d = max(0.05, round(best_dist * 1.25, 3))
        p_m = [round(node_coords[nm][0], 6), round(node_coords[nm][1], 6)]
        p_r = [round(node_coords[nr][0], 6), round(node_coords[nr][1], 6)]
        adj[nm][nr] = road_d
        adj[nr][nm] = road_d
        edge_geoms[(nm, nr)] = [p_m, p_r]
        edge_geoms[(nr, nm)] = [p_r, p_m]
        edge_names[(nm, nr)] = "Raccordo Viario Urbano"
        edge_names[(nr, nm)] = "Raccordo Viario Urbano"
        new_c = bfs_comp(nr)
        main_comp |= new_c

    # Precalcola cammini minimi Dijkstra su tutti i nodi attivi
    dist_matrix: Dict[int, Dict[int, float]] = {}
    parent_matrix: Dict[int, Dict[int, int]] = {}

    for src in all_nids:
        d_map = {src: 0.0}
        p_map: Dict[int, int] = {}
        pq = [(0.0, src)]
        while pq:
            d_u, curr = heapq.heappop(pq)
            if d_u > d_map.get(curr, float("inf")):
                continue
            for nxt, w in adj.get(curr, {}).items():
                nd = d_u + w
                if nd + 1e-9 < d_map.get(nxt, float("inf")):
                    d_map[nxt] = nd
                    p_map[nxt] = curr
                    heapq.heappush(pq, (nd, nxt))
        dist_matrix[src] = d_map
        parent_matrix[src] = p_map

    def get_shortest_path_nodes(src: int, dst: int) -> List[int]:
        if src == dst:
            return [src]
        p_map = parent_matrix.get(src, {})
        if dst not in p_map:
            return [src, dst]
        path = [dst]
        cur = dst
        while cur != src and cur in p_map:
            cur = p_map[cur]
            path.append(cur)
        path.reverse()
        return path

    return {
        "depot_node": depot_node,
        "node_coords": node_coords,
        "adj": adj,
        "edge_geoms": edge_geoms,
        "edge_names": edge_names,
        "dist_matrix": dist_matrix,
        "get_shortest_path": get_shortest_path_nodes,
        "resolved_streets": resolved_streets,
    }


def _orient_trip_sequence_dp(
    seq_indices: List[int],
    day_streets: List[Dict[str, Any]],
    dist_matrix: Dict[int, Dict[int, float]],
    depot_node: int,
) -> Tuple[float, List[Tuple[int, int, int]]]:
    """
    Programmazione Dinamica O(m) per scegliere il verso di percorrenza ottimo (u->v o v->u)
    di ogni via nel giro minimizzando i km di transito a vuoto (deadheading).
    """
    m = len(seq_indices)
    if m == 0:
        return 0.0, []

    INF = float("inf")
    dp = [[INF, INF] for _ in range(m)]
    parent = [[0, 0] for _ in range(m)]

    s0 = day_streets[seq_indices[0]]
    u0, v0 = s0["_u"], s0["_v"]
    dp[0][0] = dist_matrix.get(depot_node, {}).get(u0, INF)
    dp[0][1] = dist_matrix.get(depot_node, {}).get(v0, INF)

    for i in range(1, m):
        sp = day_streets[seq_indices[i - 1]]
        sc = day_streets[seq_indices[i]]
        up, vp = sp["_u"], sp["_v"]
        uc, vc = sc["_u"], sc["_v"]

        # Stato 0 su i: percorro uc -> vc (entro in uc, esco in vc)
        c00 = dp[i - 1][0] + dist_matrix.get(vp, {}).get(uc, INF)
        c10 = dp[i - 1][1] + dist_matrix.get(up, {}).get(uc, INF)
        if c00 <= c10:
            dp[i][0], parent[i][0] = c00, 0
        else:
            dp[i][0], parent[i][0] = c10, 1

        # Stato 1 su i: percorro vc -> uc (entro in vc, esco in uc)
        c01 = dp[i - 1][0] + dist_matrix.get(vp, {}).get(vc, INF)
        c11 = dp[i - 1][1] + dist_matrix.get(up, {}).get(vc, INF)
        if c01 <= c11:
            dp[i][1], parent[i][1] = c01, 0
        else:
            dp[i][1], parent[i][1] = c11, 1

    sm = day_streets[seq_indices[-1]]
    um, vm = sm["_u"], sm["_v"]
    tot0 = dp[m - 1][0] + dist_matrix.get(vm, {}).get(depot_node, INF)
    tot1 = dp[m - 1][1] + dist_matrix.get(um, {}).get(depot_node, INF)

    state = 0 if tot0 <= tot1 else 1
    best_dh = tot0 if state == 0 else tot1

    oriented: List[Tuple[int, int, int]] = []
    for i in range(m - 1, -1, -1):
        idx = seq_indices[i]
        st = day_streets[idx]
        if state == 0:
            oriented.append((idx, st["_u"], st["_v"]))
        else:
            oriented.append((idx, st["_v"], st["_u"]))
        state = parent[i][state]

    oriented.reverse()
    return best_dh, oriented


def _optimize_trip_2opt_dp(
    seq_indices: List[int],
    day_streets: List[Dict[str, Any]],
    dist_matrix: Dict[int, Dict[int, float]],
    depot_node: int,
) -> Tuple[float, List[Tuple[int, int, int]]]:
    """Ricerca Locale 2-Opt accoppiata a Programmazione Dinamica di orientamento."""
    best_dh, seq = _orient_trip_sequence_dp(seq_indices, day_streets, dist_matrix, depot_node)
    m = len(seq)
    if m <= 2:
        return best_dh, seq

    INF = float("inf")
    max_passes = max(30, m * 3)
    for _ in range(max_passes):
        improved = False
        for i in range(m - 1):
            prev_n = depot_node if i == 0 else seq[i - 1][2]
            ui, _vi = seq[i][1], seq[i][2]
            d_before = dist_matrix.get(prev_n, {}).get(ui, INF)
            for j in range(i + 1, m):
                next_n = depot_node if j == m - 1 else seq[j + 1][1]
                _uj, vj = seq[j][1], seq[j][2]
                d_after = dist_matrix.get(vj, {}).get(next_n, INF)
                new_bound = (
                    dist_matrix.get(prev_n, {}).get(vj, INF)
                    + dist_matrix.get(ui, {}).get(next_n, INF)
                )
                if new_bound + 1e-5 < d_before + d_after:
                    rev_seg = [(idx, vn, un) for (idx, un, vn) in reversed(seq[i : j + 1])]
                    seq[i : j + 1] = rev_seg
                    improved = True
                    break
            if improved:
                break
        if improved:
            best_dh, seq = _orient_trip_sequence_dp([x[0] for x in seq], day_streets, dist_matrix, depot_node)
        else:
            break
    return best_dh, seq


def solve_pcarp_day(
    depot: Dict[str, Any],
    streets_of_day: List[Dict[str, Any]],
    vehicles: List[Dict[str, Any]],
    day_name: str,
    graph_ctx: Optional[Dict[str, Any]] = None,
    fraction_info: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    """
    Risolve il problema CARP giornaliero con:
    - Doppio vincolo di capacità: Portata Massima (kg) E Capienza Cassone (m³) in base
      alla densità merceologica della frazione del giorno.
    - Percorsi reali sul grafo stradale (Dijkstra + 2-Opt + DP orientamento).
    - Gestione multi-viaggio (scarico intermedio all'impianto) quando il carico o il volume
      giornaliero eccede un singolo passaggio della flotta.
    """
    f_info = fraction_info or FRACTIONS_SCHEDULE.get(day_name, {"fraction": "RSU", "color": "#38bdf8", "density_kg_m3": 250.0})
    density_kg_m3 = max(40.0, float(f_info.get("density_kg_m3", 250.0)))

    if graph_ctx is None:
        graph_ctx = _build_road_graph_structure(depot, streets_of_day)

    depot_node = graph_ctx["depot_node"]
    dist_matrix = graph_ctx["dist_matrix"]
    edge_geoms = graph_ctx["edge_geoms"]
    edge_names = graph_ctx["edge_names"]
    node_coords = graph_ctx["node_coords"]
    get_sp = graph_ctx["get_shortest_path"]

    # Filtra solo le vie con raccolta attiva (> 0 kg)
    active_streets = [s for s in streets_of_day if float(s.get("demand_kg", 0) or 0) > 0]

    if not active_streets or not vehicles:
        empty_vehs = {}
        for v_idx, v in enumerate(vehicles or []):
            v_name = v.get("name", f"Mezzo_{v_idx + 1}")
            cap_kg = float(v.get("capacity_kg", v.get("capacity", 4000)))
            cap_m3 = float(v.get("volume_m3") or round(cap_kg / 250.0, 1))
            empty_vehs[v_name] = {
                "used": False,
                "day": day_name,
                "capacity": cap_kg,
                "volume_capacity_m3": cap_m3,
                "fixed_cost": float(v.get("fixed_cost", 120.0)),
                "cost_per_km": float(v.get("cost_per_km", 1.40)),
                "total_load": 0.0,
                "total_volume_m3": 0.0,
                "saturation_pct": 0.0,
                "volume_saturation_pct": 0.0,
                "binding_constraint": "NESSUNO",
                "trips_count": 0,
                "service_km": 0.0,
                "deadhead_km": 0.0,
                "total_km": 0.0,
                "shift_duration_min": 0.0,
                "max_shift_min": round(float(v.get("max_shift_hours", 6.0)) * 60.0, 0),
                "is_shift_compliant": True,
                "cost": 0.0,
                "streets_served": [],
                "movements": [],
                "route_coords": [],
            }
        return {
            "day": day_name,
            "fraction": f_info.get("fraction", "RSU"),
            "fraction_color": f_info.get("color", "#38bdf8"),
            "density_kg_m3": density_kg_m3,
            "streets_count": 0,
            "active_vehicles_count": 0,
            "total_trips_count": 0,
            "total_demand_kg": 0.0,
            "total_volume_m3": 0.0,
            "service_km": 0.0,
            "deadhead_km": 0.0,
            "total_km": 0.0,
            "max_shift_duration_min": 0.0,
            "binding_constraint": "NESSUNO",
            "cost": 0.0,
            "vehicles": empty_vehs,
        }

    # Ordina la flotta per efficienza/capacità decrescente
    veh_defs = []
    for v_idx, v in enumerate(vehicles):
        cap_kg = max(200.0, float(v.get("capacity_kg", v.get("capacity", 4000))))
        cap_m3 = max(1.0, float(v.get("volume_m3") or round(cap_kg / 250.0, 1)))
        veh_defs.append({
            "idx": v_idx,
            "name": v.get("name", f"Mezzo_{v_idx + 1}"),
            "cap_kg": cap_kg,
            "cap_m3": cap_m3,
            "fixed_cost": float(v.get("fixed_cost", 120.0)),
            "cost_per_km": float(v.get("cost_per_km", 1.40)),
            "max_shift_min": round(float(v.get("max_shift_hours", 6.0)) * 60.0, 1),
        })

    # Calcola quante vie/carico assegnare per bilanciare equamente i mezzi necessari senza attivare camion superflui
    tot_day_kg = sum(float(s.get("demand_kg", 0)) for s in active_streets)
    tot_day_m3 = tot_day_kg / density_kg_m3

    # Numero minimo di "viaggi-camion" richiesti oggi dal vincolo più stringente (Peso vs Volume)
    cum_kg = 0.0
    cum_m3 = 0.0
    min_vehs_needed = 0
    for vd in veh_defs:
        if cum_kg >= tot_day_kg - 1e-6 and cum_m3 >= tot_day_m3 - 1e-6:
            break
        cum_kg += vd["cap_kg"]
        cum_m3 += vd["cap_m3"]
        min_vehs_needed += 1
    min_vehs_needed = max(1, min_vehs_needed)

    # Costruzione viaggi capacitati (Path-Scanning + Angular Sweep Seed + 2-Opt + DP)
    unassigned = set(range(len(active_streets)))
    dep_lat, dep_lon = node_coords[depot_node]

    # Calcola angolo polare di ciascuna via per scegliere semi ben separati
    street_angles = {}
    for i, st in enumerate(active_streets):
        mx = (float(st["lat1"]) + float(st["lat2"])) / 2.0
        my = (float(st["lon1"]) + float(st["lon2"])) / 2.0
        street_angles[i] = math.atan2(mx - dep_lat, my - dep_lon)

    trips: List[Dict[str, Any]] = []
    trip_slot = 0

    while unassigned:
        vd = veh_defs[trip_slot % len(veh_defs)]
        # Per bilanciare i giri del primo turno quando servono k mezzi, usa un target morbido solo se non forza giri extra
        is_first_round = trip_slot < min_vehs_needed
        rem_slots = max(1, min_vehs_needed - trip_slot) if is_first_round else 1
        rem_kg = sum(float(active_streets[i]["demand_kg"]) for i in unassigned)
        rem_m3 = rem_kg / density_kg_m3
        soft_cap_kg = min(vd["cap_kg"], max(vd["cap_kg"] * 0.55, (rem_kg / rem_slots) * 1.12)) if rem_slots > 1 else vd["cap_kg"]
        soft_cap_m3 = min(vd["cap_m3"], max(vd["cap_m3"] * 0.55, (rem_m3 / rem_slots) * 1.12)) if rem_slots > 1 else vd["cap_m3"]

        # Scegli la prima via del viaggio: punto col minimo angolo non ancora coperto (sweep)
        seed_idx = min(unassigned, key=lambda idx: street_angles[idx])
        unassigned.remove(seed_idx)

        st0 = active_streets[seed_idx]
        q0_kg = float(st0["demand_kg"])
        q0_m3 = q0_kg / density_kg_m3

        trip_seq = [seed_idx]
        trip_kg = q0_kg
        trip_m3 = q0_m3

        d_u0 = dist_matrix.get(depot_node, {}).get(st0["_u"], 1.0)
        d_v0 = dist_matrix.get(depot_node, {}).get(st0["_v"], 1.0)
        curr_node = st0["_v"] if d_u0 <= d_v0 else st0["_u"]

        while unassigned:
            best_cand = None
            best_score = float("inf")

            # Prima cerca entro soft_cap (per equità tra mezzi), altrimenti fino a hard cap del mezzo
            for cap_limit_kg, cap_limit_m3 in ((soft_cap_kg, soft_cap_m3), (vd["cap_kg"], vd["cap_m3"])):
                for cand in unassigned:
                    stc = active_streets[cand]
                    qc_kg = float(stc["demand_kg"])
                    qc_m3 = qc_kg / density_kg_m3
                    if trip_kg + qc_kg <= cap_limit_kg + 1e-6 and trip_m3 + qc_m3 <= cap_limit_m3 + 1e-6:
                        du = dist_matrix.get(curr_node, {}).get(stc["_u"], 999.0)
                        dv = dist_matrix.get(curr_node, {}).get(stc["_v"], 999.0)
                        score = min(du, dv)
                        if score < best_score:
                            best_score = score
                            best_cand = cand
                if best_cand is not None:
                    break

            if best_cand is None:
                break

            unassigned.remove(best_cand)
            stc = active_streets[best_cand]
            qc_kg = float(stc["demand_kg"])
            trip_seq.append(best_cand)
            trip_kg += qc_kg
            trip_m3 += qc_kg / density_kg_m3
            du = dist_matrix.get(curr_node, {}).get(stc["_u"], 999.0)
            dv = dist_matrix.get(curr_node, {}).get(stc["_v"], 999.0)
            curr_node = stc["_v"] if du <= dv else stc["_u"]

        dh_km, oriented_seq = _optimize_trip_2opt_dp(trip_seq, active_streets, dist_matrix, depot_node)
        serv_km = sum(float(active_streets[idx]["_len_km"]) for idx in trip_seq)
        trips.append({
            "oriented_seq": oriented_seq,
            "load_kg": trip_kg,
            "vol_m3": trip_m3,
            "service_km": serv_km,
            "deadhead_km": dh_km,
        })
        trip_slot += 1

    # Assegna i viaggi (Trip 1, eventuale Trip 2 dopo scarico intermedio) ai veicoli fisici
    veh_assigned_trips: Dict[str, List[Dict[str, Any]]] = {vd["name"]: [] for vd in veh_defs}
    veh_est_minutes: Dict[str, float] = {vd["name"]: 0.0 for vd in veh_defs}

    for t_idx, tr in enumerate(trips):
        if t_idx < len(veh_defs):
            target_v = veh_defs[t_idx]
        else:
            # Sceglie il veicolo compatibile con minor durata turno accumulata per eseguire il 2° giro
            compatible = [
                vd for vd in veh_defs
                if vd["cap_kg"] + 1e-6 >= tr["load_kg"] and vd["cap_m3"] + 1e-6 >= tr["vol_m3"]
            ] or veh_defs
            target_v = min(compatible, key=lambda vd: veh_est_minutes[vd["name"]])

        v_name = target_v["name"]
        veh_assigned_trips[v_name].append(tr)
        # Stima minuti del viaggio: raccolta a 11 km/h + transito a 28 km/h + 8 min/t + 25 min scarico
        tr_min = (tr["service_km"] / 11.0) * 60.0 + (tr["deadhead_km"] / 28.0) * 60.0 + (tr["load_kg"] / 1000.0) * 8.0 + 25.0
        veh_est_minutes[v_name] += tr_min

    # Ricostruzione dettagliata di movimenti, polilinee stradali reali e KPI per veicolo
    veh_solutions: Dict[str, Any] = {}
    day_tot_km = 0.0
    day_serv_km = 0.0
    day_dh_km = 0.0
    day_tot_cost = 0.0
    day_tot_kg = 0.0
    day_tot_m3 = 0.0
    active_veh_count = 0
    max_shift_day = 0.0
    weight_bound_count = 0
    vol_bound_count = 0

    def append_geom_points(target_coords: List[List[float]], pts: List[List[float]]):
        for pt in pts:
            if not target_coords or (abs(target_coords[-1][0] - pt[0]) > 1e-6 or abs(target_coords[-1][1] - pt[1]) > 1e-6):
                target_coords.append([round(float(pt[0]), 6), round(float(pt[1]), 6)])

    for vd in veh_defs:
        v_name = vd["name"]
        my_trips = veh_assigned_trips[v_name]
        if not my_trips:
            veh_solutions[v_name] = {
                "used": False,
                "day": day_name,
                "capacity": vd["cap_kg"],
                "volume_capacity_m3": vd["cap_m3"],
                "fixed_cost": vd["fixed_cost"],
                "cost_per_km": vd["cost_per_km"],
                "total_load": 0.0,
                "total_volume_m3": 0.0,
                "max_trip_load_kg": 0.0,
                "max_trip_volume_m3": 0.0,
                "saturation_pct": 0.0,
                "volume_saturation_pct": 0.0,
                "binding_constraint": "NESSUNO",
                "trips_count": 0,
                "service_km": 0.0,
                "deadhead_km": 0.0,
                "total_km": 0.0,
                "shift_duration_min": 0.0,
                "max_shift_min": vd["max_shift_min"],
                "is_shift_compliant": True,
                "cost": 0.0,
                "streets_served": [],
                "movements": [],
                "route_coords": [],
            }
            continue

        active_veh_count += 1
        movements: List[Dict[str, Any]] = []
        served_list: List[Dict[str, Any]] = []
        full_route_coords: List[List[float]] = []

        v_serv_km = 0.0
        v_dh_km = 0.0
        v_tot_kg = 0.0
        v_tot_m3 = 0.0
        max_trip_kg = 0.0
        max_trip_m3 = 0.0

        for trip_num, tr in enumerate(my_trips, start=1):
            curr_node = depot_node
            max_trip_kg = max(max_trip_kg, tr["load_kg"])
            max_trip_m3 = max(max_trip_m3, tr["vol_m3"])

            for (s_idx, u_start, v_finish) in tr["oriented_seq"]:
                st = active_streets[s_idx]

                # 1. Transito a vuoto su rete stradale reale (Dijkstra) da curr_node a u_start
                if curr_node != u_start:
                    sp_nodes = get_sp(curr_node, u_start)
                    for k_i in range(len(sp_nodes) - 1):
                        na, nb = sp_nodes[k_i], sp_nodes[k_i + 1]
                        seg_km = graph_ctx["adj"].get(na, {}).get(nb, haversine_km(*node_coords[na], *node_coords[nb]))
                        seg_geom = edge_geoms.get(
                            (na, nb),
                            [[node_coords[na][0], node_coords[na][1]], [node_coords[nb][0], node_coords[nb][1]]],
                        )
                        v_dh_km += seg_km
                        append_geom_points(full_route_coords, seg_geom)
                        movements.append({
                            "type": "TRANSITO",
                            "trip": trip_num,
                            "u": na,
                            "v": nb,
                            "street_name": edge_names.get((na, nb), f"Transito {na}->{nb}"),
                            "length_km": round(seg_km, 3),
                            "demand_kg": 0.0,
                            "volume_m3": 0.0,
                            "geometry": seg_geom,
                        })

                # 2. Raccolta attiva lungo la via orientata u_start -> v_finish
                s_km = float(st["_len_km"])
                s_kg = float(st["demand_kg"])
                s_m3 = round(s_kg / density_kg_m3, 2)
                s_geom = st["_geom_uv"] if u_start == st["_u"] else list(reversed(st["_geom_uv"]))

                v_serv_km += s_km
                v_tot_kg += s_kg
                v_tot_m3 += s_kg / density_kg_m3
                append_geom_points(full_route_coords, s_geom)

                movements.append({
                    "type": "SERVIZIO",
                    "trip": trip_num,
                    "u": u_start,
                    "v": v_finish,
                    "street_id": st.get("id"),
                    "street_name": st.get("name"),
                    "user_type": st.get("user_type", "res_std"),
                    "length_km": round(s_km, 3),
                    "demand_kg": round(s_kg, 1),
                    "volume_m3": s_m3,
                    "geometry": s_geom,
                })

                served_list.append({
                    "id": st.get("id"),
                    "name": st.get("name"),
                    "trip": trip_num,
                    "user_type": st.get("user_type", "res_std"),
                    "length_km": round(s_km, 2),
                    "demand_kg": round(s_kg, 1),
                    "volume_m3": s_m3,
                    "lat1": round(s_geom[0][0], 6),
                    "lon1": round(s_geom[0][1], 6),
                    "lat2": round(s_geom[-1][0], 6),
                    "lon2": round(s_geom[-1][1], 6),
                    "geometry": s_geom,
                })
                curr_node = v_finish

            # 3. Rientro a vuoto all'impianto / deposito a fine giro
            if curr_node != depot_node:
                sp_nodes = get_sp(curr_node, depot_node)
                for k_i in range(len(sp_nodes) - 1):
                    na, nb = sp_nodes[k_i], sp_nodes[k_i + 1]
                    seg_km = graph_ctx["adj"].get(na, {}).get(nb, haversine_km(*node_coords[na], *node_coords[nb]))
                    seg_geom = edge_geoms.get(
                        (na, nb),
                        [[node_coords[na][0], node_coords[na][1]], [node_coords[nb][0], node_coords[nb][1]]],
                    )
                    v_dh_km += seg_km
                    append_geom_points(full_route_coords, seg_geom)
                    movements.append({
                        "type": "TRANSITO",
                        "trip": trip_num,
                        "u": na,
                        "v": nb,
                        "street_name": edge_names.get((na, nb), f"Rientro {na}->{nb}"),
                        "length_km": round(seg_km, 3),
                        "demand_kg": 0.0,
                        "volume_m3": 0.0,
                        "geometry": seg_geom,
                    })

            if trip_num < len(my_trips):
                movements.append({
                    "type": "SCARICO",
                    "trip": trip_num,
                    "u": depot_node,
                    "v": depot_node,
                    "street_name": f"Scarico Impianto {f_info.get('short', 'RSU')} (Fine {trip_num}° Giro)",
                    "length_km": 0.0,
                    "demand_kg": 0.0,
                    "volume_m3": 0.0,
                    "geometry": [],
                })

        v_tot_km = round(v_serv_km + v_dh_km, 2)
        v_cost = round(vd["fixed_cost"] + v_tot_km * vd["cost_per_km"], 2)

        wt_sat_pct = round(min(100.0, (max_trip_kg / vd["cap_kg"]) * 100.0), 1)
        vol_sat_pct = round(min(100.0, (max_trip_m3 / vd["cap_m3"]) * 100.0), 1)
        if vol_sat_pct > wt_sat_pct + 1.0:
            bind = "VOLUME (m³)"
            vol_bound_count += 1
        else:
            bind = "PESO (kg)"
            weight_bound_count += 1

        # Durata turno realistica: raccolta 11 km/h, transito 28 km/h, 0.7 min/via manovre, 7 min/ton, 22 min/scarico
        shift_min = round(
            (v_serv_km / 11.0) * 60.0
            + (v_dh_km / 28.0) * 60.0
            + len(served_list) * 0.7
            + (v_tot_kg / 1000.0) * 7.0
            + len(my_trips) * 22.0,
            1,
        )
        max_shift_day = max(max_shift_day, shift_min)

        day_serv_km += v_serv_km
        day_dh_km += v_dh_km
        day_tot_km += v_tot_km
        day_tot_cost += v_cost
        day_tot_kg += v_tot_kg
        day_tot_m3 += v_tot_m3

        veh_solutions[v_name] = {
            "used": True,
            "day": day_name,
            "capacity": vd["cap_kg"],
            "volume_capacity_m3": vd["cap_m3"],
            "fixed_cost": vd["fixed_cost"],
            "cost_per_km": vd["cost_per_km"],
            "total_load": round(v_tot_kg, 1),
            "total_volume_m3": round(v_tot_m3, 2),
            "max_trip_load_kg": round(max_trip_kg, 1),
            "max_trip_volume_m3": round(max_trip_m3, 2),
            "saturation_pct": wt_sat_pct,
            "volume_saturation_pct": vol_sat_pct,
            "binding_constraint": bind,
            "trips_count": len(my_trips),
            "service_km": round(v_serv_km, 2),
            "deadhead_km": round(v_dh_km, 2),
            "total_km": v_tot_km,
            "shift_duration_min": shift_min,
            "max_shift_min": vd["max_shift_min"],
            "is_shift_compliant": shift_min <= vd["max_shift_min"],
            "cost": v_cost,
            "streets_served": served_list,
            "movements": movements,
            "route_coords": full_route_coords,
        }

    day_bind = "VOLUME (m³)" if vol_bound_count > weight_bound_count else ("PESO (kg)" if active_veh_count > 0 else "NESSUNO")

    return {
        "day": day_name,
        "fraction": f_info.get("fraction", "RSU"),
        "fraction_short": f_info.get("short", "RSU"),
        "fraction_color": f_info.get("color", "#38bdf8"),
        "density_kg_m3": density_kg_m3,
        "streets_count": len(active_streets),
        "active_vehicles_count": active_veh_count,
        "total_trips_count": len(trips),
        "total_demand_kg": round(day_tot_kg, 1),
        "total_volume_m3": round(day_tot_m3, 2),
        "service_km": round(day_serv_km, 2),
        "deadhead_km": round(day_dh_km, 2),
        "total_km": round(day_tot_km, 2),
        "max_shift_duration_min": round(max_shift_day, 1),
        "binding_constraint": day_bind,
        "cost": round(day_tot_cost, 2),
        "vehicles": veh_solutions,
    }


def solve_pcarp(
    depot: Dict[str, Any],
    streets: List[Dict[str, Any]],
    vehicles: List[Dict[str, Any]],
    selected_day: Optional[str] = None,
    nodes: Optional[List[Dict[str, Any]]] = None,
    depot_node: int = 0,
    depot_info: Optional[Dict[str, Any]] = None,
    fractions_schedule: Optional[Dict[str, Any]] = None,
    auto_balance_calendar: bool = False,
    respect_manual_locks: bool = True,
) -> Dict[str, Any]:
    """
    Risolve l'intero problema PCARP settimanale (Lunedì - Sabato):
    1. Se richiesto (auto_balance_calendar=True), ottimizza via MILP l'assegnazione dei giorni
       di raccolta alle vie/micro-zone livellando il fabbisogno giornaliero di compattatori.
    2. Costruisce una sola volta il grafo stradale comunale e i cammini minimi Dijkstra.
    3. Risolve il routing capacitato Peso+Volume (2-Opt + Programmazione Dinamica) per ogni giorno.
    """
    frac_sched = {k: dict(v) for k, v in FRACTIONS_SCHEDULE.items()}
    if fractions_schedule and isinstance(fractions_schedule, dict):
        for k, v in fractions_schedule.items():
            if k in frac_sched and isinstance(v, dict):
                frac_sched[k].update(v)

    calendar_opt_info = None
    if auto_balance_calendar:
        calendar_opt_info = optimize_pcarp_calendar(
            streets=streets,
            vehicles=vehicles,
            depot=depot,
            fractions_schedule=frac_sched,
            respect_manual_locks=respect_manual_locks,
        )

    # Precostruisce il grafo viario completo una sola volta per tutta la settimana
    graph_ctx = _build_road_graph_structure(
        depot=depot,
        streets=streets,
        nodes=nodes,
        depot_node=depot_node,
        depot_info=depot_info,
    )
    resolved_streets = graph_ctx["resolved_streets"]

    daily_solutions: Dict[str, Any] = {}
    weekly_total_km = 0.0
    weekly_service_km = 0.0
    weekly_deadhead_km = 0.0
    weekly_total_cost = 0.0
    weekly_total_demand = 0.0
    weekly_total_volume = 0.0
    weekly_total_streets = 0
    daily_costs = []
    daily_active_trucks = []

    for d in DAYS_OF_WEEK:
        streets_for_day = [
            s for s in resolved_streets
            if float(s.get("demand_kg", 0) or 0) > 0
            and s.get("user_type") != "transit"
            and (d in (s.get("days") or []))
        ]
        sol_day = solve_pcarp_day(
            depot=depot,
            streets_of_day=streets_for_day,
            vehicles=vehicles,
            day_name=d,
            graph_ctx=graph_ctx,
            fraction_info=frac_sched.get(d),
        )
        daily_solutions[d] = sol_day

        weekly_total_km += sol_day["total_km"]
        weekly_service_km += sol_day["service_km"]
        weekly_deadhead_km += sol_day["deadhead_km"]
        weekly_total_cost += sol_day["cost"]
        weekly_total_demand += sol_day["total_demand_kg"]
        weekly_total_volume += sol_day["total_volume_m3"]
        weekly_total_streets += sol_day["streets_count"]
        daily_costs.append(sol_day["cost"])
        daily_active_trucks.append(sol_day["active_vehicles_count"])

    avg_cost = weekly_total_cost / len(DAYS_OF_WEEK) if DAYS_OF_WEEK else 0.0
    if avg_cost > 0:
        std_cost = math.sqrt(sum((c - avg_cost) ** 2 for c in daily_costs) / len(daily_costs))
        balance_index_pct = round(max(0.0, min(100.0, (1.0 - (std_cost / max(1.0, avg_cost))) * 100.0)), 1)
    else:
        balance_index_pct = 100.0

    peak_vehicles_needed = max(daily_active_trucks) if daily_active_trucks else 0
    min_vehicles_day = min(daily_active_trucks) if daily_active_trucks else 0

    return {
        "status": "Ottimale",
        "selected_day": selected_day or "ALL",
        "calendar_optimization": calendar_opt_info,
        "fractions_schedule": frac_sched,
        "updated_streets": streets if auto_balance_calendar else None,
        "weekly_summary": {
            "total_km": round(weekly_total_km, 1),
            "service_km": round(weekly_service_km, 1),
            "deadhead_km": round(weekly_deadhead_km, 1),
            "deadhead_ratio_pct": round((weekly_deadhead_km / max(0.1, weekly_total_km)) * 100.0, 1),
            "total_cost": round(weekly_total_cost, 2),
            "total_demand_kg": round(weekly_total_demand, 1),
            "total_volume_m3": round(weekly_total_volume, 1),
            "total_serviced_street_events": weekly_total_streets,
            "avg_cost_per_day": round(avg_cost, 2),
            "peak_vehicles_needed": peak_vehicles_needed,
            "min_vehicles_needed": min_vehicles_day,
            "weekly_balance_index_pct": balance_index_pct,
        },
        "days": daily_solutions,
        "daily_solutions": daily_solutions,
        "weekly_total_km": round(weekly_total_km, 1),
        "weekly_total_cost": round(weekly_total_cost, 2),
        "weekly_total_demand": round(weekly_total_demand, 1),
        "weekly_total_volume_m3": round(weekly_total_volume, 1),
    }
