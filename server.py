"""
Server Web per la Piattaforma OR-Route:
Modelli di Ricerca Operativa per l'Ottimizzazione delle Flotte Aziendali.
Fornisce API REST per:
- CARP (Capacitated Arc Routing Problem - raccolta rifiuti e servizi a rete)
- CVRP (Capacitated Vehicle Routing Problem - consegne e logistica merci)
- VRPTW (Vehicle Routing Problem with Time Windows - consegne con fasce orarie)
- Calcolatori ROI e selettore guidato per esigenze aziendali
"""

import os
import json
import http.server
import socketserver
import urllib.parse
import urllib.request
import urllib.error
import time
import datetime
from typing import Dict, Any

from carp_model import solve_carp_from_config
from gis_pipeline import build_graph_from_config, genera_mappa_percorso
import cvrp_model
import vrptw_model
import ev_vrp_model
import vrppd_model
import mdvrp_model
import pcarp_model
import carptw_model
import carpif_model
import dcarp_model
import auth_db

PORT = int(os.environ.get("PORT", 8085))
BASE_DIR = os.path.dirname(os.path.abspath(__file__))

# Configurazione Architettura Ibrida: Render (Frontend) + Oracle Cloud (Backend Computazionale)
IS_RENDER = os.environ.get("RENDER") is not None
ORACLE_BACKEND_URL = os.environ.get("ORACLE_BACKEND_URL")
if not ORACLE_BACKEND_URL and IS_RENDER:
    # URL IP statico permanente del backend computazionale Oracle VPS (attivo 24/7)
    ORACLE_BACKEND_URL = "http://79.76.126.238:8085"
CONFIG_PATH = os.path.join(BASE_DIR, "data", "config_aree_raccolta.json")
CVRP_CONFIG_PATH = os.path.join(BASE_DIR, "data", "config_cvrp.json")
VRPTW_CONFIG_PATH = os.path.join(BASE_DIR, "data", "config_vrptw.json")
EV_VRP_CONFIG_PATH = os.path.join(BASE_DIR, "data", "config_ev_vrp.json")
VRPPD_CONFIG_PATH = os.path.join(BASE_DIR, "data", "config_vrppd.json")
MDVRP_CONFIG_PATH = os.path.join(BASE_DIR, "data", "config_mdvrp.json")
PCARP_CONFIG_PATH = os.path.join(BASE_DIR, "data", "config_pcarp.json")
CARPTW_CONFIG_PATH = os.path.join(BASE_DIR, "data", "config_carptw.json")
CARPIF_CONFIG_PATH = os.path.join(BASE_DIR, "data", "config_carpif.json")
DCARP_CONFIG_PATH = os.path.join(BASE_DIR, "data", "config_dcarp.json")
OUTPUT_MAP_PATH = os.path.join(BASE_DIR, "output", "percorso_raccolta.html")
WEB_DIR = os.path.join(BASE_DIR, "web")

DEFAULT_CONFIG = {
    "depot_node": 0,
    "depot_info": {
        "exact_lat": 45.6670,
        "exact_lon": 12.2450,
        "address": "Cantiere Deposito Centrale RSU Treviso"
    },
    "nodes": [
        {"id": 0, "name": "Deposito Centrale RSU", "lat": 45.6670, "lon": 12.2450},
        {"id": 1, "name": "Incrocio 1 (Nord-Est)", "lat": 45.6695, "lon": 12.2480},
        {"id": 2, "name": "Incrocio 2 (Via Roma / Garibaldi)", "lat": 45.6720, "lon": 12.2530},
        {"id": 3, "name": "Incrocio 3 (Via Dante)", "lat": 45.6680, "lon": 12.2560},
        {"id": 4, "name": "Incrocio 4 (Viale Europa)", "lat": 45.6645, "lon": 12.2490}
    ],
    "streets": [
        {"id": "R1", "name": "Raccordo Deposito 1", "u": 0, "v": 1, "transit_cost": 3.0, "service_cost": 3.0, "demand_kg": 0, "zone_type": "transit", "day": "ALL", "description": "Raccordo cantiere nord (transito)"},
        {"id": "R4", "name": "Raccordo Deposito 4", "u": 0, "v": 4, "transit_cost": 4.0, "service_cost": 4.0, "demand_kg": 0, "zone_type": "transit", "day": "ALL", "description": "Raccordo cantiere sud (transito)"},
        {"id": "VR", "name": "Via Roma", "u": 1, "v": 2, "transit_cost": 2.5, "service_cost": 4.5, "demand_kg": 1800, "zone_type": "res_high", "day": 1, "description": "Centro storico: raccolta porta a porta"},
        {"id": "CG", "name": "Corso Garibaldi", "u": 2, "v": 3, "transit_cost": 3.0, "service_cost": 5.0, "demand_kg": 2200, "zone_type": "commercial", "day": 1, "description": "Arteria commerciale ad alta densità"},
        {"id": "VD", "name": "Via Dante", "u": 3, "v": 4, "transit_cost": 2.0, "service_cost": 4.0, "demand_kg": 1500, "zone_type": "res_std", "day": 2, "description": "Zona residenziale est"},
        {"id": "VE", "name": "Viale Europa", "u": 1, "v": 4, "transit_cost": 3.5, "service_cost": 6.0, "demand_kg": 2000, "zone_type": "res_high", "day": 2, "description": "Quartiere residenziale ovest"},
        {"id": "BT", "name": "Bretella di Transito", "u": 2, "v": 4, "transit_cost": 3.0, "service_cost": 3.0, "demand_kg": 0, "zone_type": "transit", "day": "ALL", "description": "Bretella di transito veloce"}
    ],
    "vehicles": [
        {"name": "Compattatore_1", "capacity_kg": 4500, "fixed_cost": 100.0, "description": "Mezzo pesante 2 assi per centro e assi primari"},
        {"name": "Compattatore_2", "capacity_kg": 4500, "fixed_cost": 100.0, "description": "Mezzo satellite per completamento aree residenziali"}
    ],
    "settings": {
        "deadhead_upper_bound": 5,
        "service_speed_factor": 1.8
    }
}


def load_config() -> Dict[str, Any]:
    if os.path.exists(CONFIG_PATH):
        try:
            with open(CONFIG_PATH, "r", encoding="utf-8") as f:
                data = json.load(f)
                if isinstance(data, dict) and data.get("streets") and len(data["streets"]) > 0:
                    return data
                print("[CONFIG] config_aree_raccolta.json non valida o vuota. Ripristino configurazione predefinita.")
        except Exception as e:
            print(f"Errore lettura config: {e}. Uso predefinito.")
    return DEFAULT_CONFIG.copy()


def save_config(cfg: Dict[str, Any]):
    if not isinstance(cfg, dict) or not cfg.get("streets") or len(cfg["streets"]) == 0:
        print("[CONFIG] save_config rifiutato: configurazione priva di tratte stradali ('streets').")
        return
    os.makedirs(os.path.dirname(CONFIG_PATH), exist_ok=True)
    with open(CONFIG_PATH, "w", encoding="utf-8") as f:
        json.dump(cfg, f, indent=2, ensure_ascii=False)



def load_cvrp_config() -> Dict[str, Any]:
    if os.path.exists(CVRP_CONFIG_PATH):
        try:
            with open(CVRP_CONFIG_PATH, "r", encoding="utf-8") as f:
                return json.load(f)
        except Exception:
            pass
    return cvrp_model.get_default_cvrp_scenario()


def save_cvrp_config(cfg: Dict[str, Any]):
    os.makedirs(os.path.dirname(CVRP_CONFIG_PATH), exist_ok=True)
    with open(CVRP_CONFIG_PATH, "w", encoding="utf-8") as f:
        json.dump(cfg, f, indent=2, ensure_ascii=False)


def load_vrptw_config() -> Dict[str, Any]:
    if os.path.exists(VRPTW_CONFIG_PATH):
        try:
            with open(VRPTW_CONFIG_PATH, "r", encoding="utf-8") as f:
                return json.load(f)
        except Exception:
            pass
    return vrptw_model.get_default_vrptw_scenario()


def save_vrptw_config(cfg: Dict[str, Any]):
    os.makedirs(os.path.dirname(VRPTW_CONFIG_PATH), exist_ok=True)
    with open(VRPTW_CONFIG_PATH, "w", encoding="utf-8") as f:
        json.dump(cfg, f, indent=2, ensure_ascii=False)


def load_ev_vrp_config() -> Dict[str, Any]:
    if os.path.exists(EV_VRP_CONFIG_PATH):
        try:
            with open(EV_VRP_CONFIG_PATH, "r", encoding="utf-8") as f:
                return json.load(f)
        except Exception:
            pass
    return ev_vrp_model.get_default_ev_vrp_scenario()


def save_ev_vrp_config(cfg: Dict[str, Any]):
    os.makedirs(os.path.dirname(EV_VRP_CONFIG_PATH), exist_ok=True)
    with open(EV_VRP_CONFIG_PATH, "w", encoding="utf-8") as f:
        json.dump(cfg, f, indent=2, ensure_ascii=False)


def load_vrppd_config() -> Dict[str, Any]:
    if os.path.exists(VRPPD_CONFIG_PATH):
        try:
            with open(VRPPD_CONFIG_PATH, "r", encoding="utf-8") as f:
                return json.load(f)
        except Exception:
            pass
    return vrppd_model.get_default_vrppd_scenario()


def save_vrppd_config(cfg: Dict[str, Any]):
    os.makedirs(os.path.dirname(VRPPD_CONFIG_PATH), exist_ok=True)
    with open(VRPPD_CONFIG_PATH, "w", encoding="utf-8") as f:
        json.dump(cfg, f, indent=2, ensure_ascii=False)


def load_mdvrp_config() -> Dict[str, Any]:
    if os.path.exists(MDVRP_CONFIG_PATH):
        try:
            with open(MDVRP_CONFIG_PATH, "r", encoding="utf-8") as f:
                return json.load(f)
        except Exception:
            pass
    return mdvrp_model.get_default_mdvrp_scenario()


def save_mdvrp_config(cfg: Dict[str, Any]):
    os.makedirs(os.path.dirname(MDVRP_CONFIG_PATH), exist_ok=True)
    with open(MDVRP_CONFIG_PATH, "w", encoding="utf-8") as f:
        json.dump(cfg, f, indent=2, ensure_ascii=False)


def load_pcarp_config() -> Dict[str, Any]:
    if os.path.exists(PCARP_CONFIG_PATH):
        try:
            with open(PCARP_CONFIG_PATH, "r", encoding="utf-8") as f:
                data = json.load(f)
            if isinstance(data, dict) and "config" in data and isinstance(data["config"], dict):
                data = data["config"]
            if isinstance(data, dict) and isinstance(data.get("streets"), list) and isinstance(data.get("vehicles"), list):
                if "fractions_schedule" not in data or not isinstance(data["fractions_schedule"], dict):
                    data["fractions_schedule"] = {k: dict(v) for k, v in pcarp_model.FRACTIONS_SCHEDULE.items()}
                else:
                    for d_k, d_def in pcarp_model.FRACTIONS_SCHEDULE.items():
                        if d_k not in data["fractions_schedule"]:
                            data["fractions_schedule"][d_k] = dict(d_def)
                        elif "density_kg_m3" not in data["fractions_schedule"][d_k]:
                            data["fractions_schedule"][d_k]["density_kg_m3"] = d_def["density_kg_m3"]
                for v in data["vehicles"]:
                    if "volume_m3" not in v or not v.get("volume_m3"):
                        cap = float(v.get("capacity_kg", v.get("capacity", 4000)))
                        v["volume_m3"] = round(cap / 250.0, 1)
                return data
        except Exception:
            pass
    return pcarp_model.get_default_pcarp_scenario()


def save_pcarp_config(cfg: Dict[str, Any]):
    if isinstance(cfg, dict) and "config" in cfg and isinstance(cfg["config"], dict) and "streets" not in cfg:
        cfg = cfg["config"]
    if not isinstance(cfg, dict) or not isinstance(cfg.get("vehicles"), list) or not isinstance(cfg.get("streets"), list):
        return
    os.makedirs(os.path.dirname(PCARP_CONFIG_PATH), exist_ok=True)
    with open(PCARP_CONFIG_PATH, "w", encoding="utf-8") as f:
        json.dump(cfg, f, indent=2, ensure_ascii=False)


def load_carptw_config() -> Dict[str, Any]:
    if os.path.exists(CARPTW_CONFIG_PATH):
        try:
            with open(CARPTW_CONFIG_PATH, "r", encoding="utf-8") as f:
                return json.load(f)
        except Exception:
            pass
    return carptw_model.get_default_carptw_scenario()


def save_carptw_config(cfg: Dict[str, Any]):
    os.makedirs(os.path.dirname(CARPTW_CONFIG_PATH), exist_ok=True)
    with open(CARPTW_CONFIG_PATH, "w", encoding="utf-8") as f:
        json.dump(cfg, f, indent=2, ensure_ascii=False)


def load_carpif_config() -> Dict[str, Any]:
    if os.path.exists(CARPIF_CONFIG_PATH):
        try:
            with open(CARPIF_CONFIG_PATH, "r", encoding="utf-8") as f:
                return json.load(f)
        except Exception:
            pass
    return carpif_model.get_default_carpif_scenario()


def save_carpif_config(cfg: Dict[str, Any]):
    os.makedirs(os.path.dirname(CARPIF_CONFIG_PATH), exist_ok=True)
    with open(CARPIF_CONFIG_PATH, "w", encoding="utf-8") as f:
        json.dump(cfg, f, indent=2, ensure_ascii=False)


def load_dcarp_config() -> Dict[str, Any]:
    if os.path.exists(DCARP_CONFIG_PATH):
        try:
            with open(DCARP_CONFIG_PATH, "r", encoding="utf-8") as f:
                return json.load(f)
        except Exception:
            pass
    return dcarp_model.get_default_dcarp_scenario()


def save_dcarp_config(cfg: Dict[str, Any]):
    os.makedirs(os.path.dirname(DCARP_CONFIG_PATH), exist_ok=True)
    with open(DCARP_CONFIG_PATH, "w", encoding="utf-8") as f:
        json.dump(cfg, f, indent=2, ensure_ascii=False)


class CARPRequestHandler(http.server.SimpleHTTPRequestHandler):
    def get_auth_token(self) -> str:
        """Estrae il token di sessione da Authorization: Bearer, X-Auth-Token o query string."""
        auth_header = self.headers.get("Authorization")
        if auth_header and auth_header.startswith("Bearer "):
            return auth_header.split(" ", 1)[1].strip()
        custom_header = self.headers.get("X-Auth-Token") or self.headers.get("X-Session-Token")
        if custom_header:
            return custom_header.strip()
        parsed = urllib.parse.urlparse(self.path)
        qs = urllib.parse.parse_qs(parsed.query)
        if "token" in qs and qs["token"]:
            return qs["token"][0].strip()
        return None

    def get_auth_user(self):
        """Recupera l'utente collegato al token inviato nella richiesta."""
        token = self.get_auth_token()
        if not token:
            return None
        return auth_db.get_user_by_token(token)

    def send_json(self, status: int, data: dict):
        """Invia una risposta JSON codificata UTF-8 con header CORS corretti."""
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.end_headers()
        self.wfile.write(json.dumps(data, ensure_ascii=False).encode("utf-8"))

    def check_auth(self) -> bool:
        auth_user = os.environ.get("OR_ROUTE_AUTH_USER")
        auth_pass = os.environ.get("OR_ROUTE_AUTH_PASS")
        if not auth_user or not auth_pass:
            return True

        auth_header = self.headers.get("Authorization")
        if not auth_header or not auth_header.startswith("Basic "):
            return False

        import base64
        try:
            encoded_cred = auth_header.split(" ", 1)[1]
            decoded_cred = base64.b64decode(encoded_cred).decode("utf-8")
            username, password = decoded_cred.split(":", 1)
            return (username == auth_user and password == auth_pass)
        except Exception:
            return False

    def require_auth(self):
        self.send_response(401)
        self.send_header("WWW-Authenticate", 'Basic realm="OR-Route Optimization Platform"')
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.end_headers()
        self.wfile.write(b"<h1>401 Accesso Riservato</h1><p>Inserire credenziali valide per accedere alla piattaforma OR-Route.</p>")

    def proxy_to_oracle(self, target_backend: str, body_bytes: bytes = None) -> bool:
        """Inoltra la richiesta di calcolo alla VPS Oracle Cloud e restituisce il risultato al client."""
        try:
            target_url = f"{target_backend.rstrip('/')}{self.path}"
            headers = {
                "User-Agent": "OR-Route-Hybrid-Gateway/1.0"
            }
            for h in ("Content-Type", "Authorization", "X-Auth-Token", "X-Session-Token"):
                if h in self.headers:
                    headers[h] = self.headers[h]
            if body_bytes is not None:
                headers["Content-Length"] = str(len(body_bytes))

            req = urllib.request.Request(target_url, data=body_bytes, headers=headers, method=self.command)
            with urllib.request.urlopen(req, timeout=120) as resp:
                self.send_response(resp.status)
                for k, v in resp.getheaders():
                    if k.lower() not in ("transfer-encoding", "content-encoding", "access-control-allow-origin"):
                        self.send_header(k, v)
                self.send_header("X-Engine", "Oracle-Cloud-Ampere-ARM")
                self.end_headers()
                self.wfile.write(resp.read())
                return True
        except urllib.error.HTTPError as e:
            self.send_response(e.code)
            for k, v in e.headers.items():
                if k.lower() not in ("transfer-encoding", "content-encoding", "access-control-allow-origin"):
                    self.send_header(k, v)
            self.end_headers()
            self.wfile.write(e.read())
            return True
        except Exception as e:
            print(f"[HYBRID GATEWAY] Avviso: VPS Oracle non raggiungibile ({e}), fallback al calcolo locale...", flush=True)
            return False

    def end_headers(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Auth-Token, X-Session-Token")
        self.send_header("Cache-Control", "no-cache, no-store, must-revalidate")
        self.send_header("Pragma", "no-cache")
        self.send_header("Expires", "0")
        req_path = urllib.parse.urlparse(getattr(self, "path", "") or "").path
        if req_path.startswith("/api/") or req_path.startswith("/output/") or req_path == "/percorso_raccolta.html":
            self.send_header("X-Robots-Tag", "noindex, nofollow")
        super().end_headers()

    def _safe_web_file(self, rel_path: str):
        """Restituisce il percorso reale solo se il file è dentro WEB_DIR e non è un dotfile."""
        cleaned = urllib.parse.unquote(rel_path).lstrip("/")
        if not cleaned:
            return None
        parts = cleaned.replace("\\", "/").split("/")
        if any(p.startswith(".") or p == ".." for p in parts):
            return None
        web_root = os.path.realpath(WEB_DIR)
        candidate = os.path.realpath(os.path.join(web_root, cleaned))
        if not (candidate == web_root or candidate.startswith(web_root + os.sep)):
            return None
        if os.path.exists(candidate) and os.path.isfile(candidate):
            return candidate
        return None

    def _legacy_redirect_target(self, path: str, query: str):
        """Reindirizza con 301 gli alias legacy (.html / /contact) verso gli URL canonici."""
        legacy_map = {
            "/index.html": "/",
            "/contatti.html": "/contatti",
            "/contact": "/contatti",
            "/contact.html": "/contatti",
            "/privacy.html": "/privacy",
            "/privacy-policy": "/privacy",
        }
        target = legacy_map.get(path)
        if not target:
            return None
        qs = urllib.parse.parse_qs(query)
        if qs.get("lang", [""])[0].lower() == "en" and target in ("/", "/contatti"):
            return f"{target}?lang=en"
        return target

    def do_OPTIONS(self):
        self.send_response(200)
        self.end_headers()

    def do_HEAD(self):
        if not self.check_auth():
            self.require_auth()
            return
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path.rstrip("/") or "/"
        redir = self._legacy_redirect_target(path, parsed.query)
        if redir:
            self.send_response(301)
            self.send_header("Location", redir)
            self.end_headers()
            return
        html_routes = {"/", "/contatti", "/privacy", "/chi-siamo", "/termini", "/guide",
                       "/cvrp", "/vrptw", "/carp", "/ev-vrp", "/vrppd", "/mdvrp", "/pcarp", "/carptw", "/carpif", "/dcarp", "/faq"}
        if path in html_routes:
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.end_headers()
            return
        if path.startswith("/guide/") and self._safe_web_file(path + ".html"):
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.end_headers()
            return
        if path in ("/robots.txt", "/ads.txt", "/llms.txt"):
            self.send_response(200)
            self.send_header("Content-Type", "text/plain; charset=utf-8")
            self.end_headers()
            return
        if path in ("/sitemap.xml", "/sitemap-main.xml", "/BingSiteAuth.xml"):
            self.send_response(200)
            self.send_header("Content-Type", "application/xml; charset=utf-8")
            self.end_headers()
            return
        if path in ("/output/percorso_raccolta.html", "/percorso_raccolta.html") and os.path.exists(OUTPUT_MAP_PATH):
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.end_headers()
            return
        if self._safe_web_file(path):
            self.send_response(200)
            self.end_headers()
            return
        self.send_response(404)
        self.end_headers()

    def do_GET(self):
        if not self.check_auth():
            self.require_auth()
            return

        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path


        # --------------------- AUTH & SCENARI UTENTE (LOCALE SQLITE) ---------------------
        if path == "/api/auth/me":
            user = self.get_auth_user()
            if user:
                self.send_json(200, {"success": True, "user": user})
            else:
                self.send_json(200, {"success": False, "user": None})
            return

        elif path == "/api/scenarios":
            user = self.get_auth_user()
            if not user:
                self.send_json(401, {"success": False, "error": "Accedi per visualizzare le tue configurazioni salvate."})
                return
            qs = urllib.parse.parse_qs(parsed.query)
            m_type = qs.get("model_type", [None])[0]
            scenarios = auth_db.get_user_scenarios(user["id"], m_type)
            self.send_json(200, {"success": True, "scenarios": scenarios})
            return

        elif path.startswith("/api/scenarios/"):
            user = self.get_auth_user()
            if not user:
                self.send_json(401, {"success": False, "error": "Accedi per visualizzare la configurazione."})
                return
            parts = path.strip("/").split("/")
            if len(parts) == 3 and parts[2].isdigit():
                scen_id = int(parts[2])
                scen = auth_db.get_scenario(scen_id, user["id"])
                if scen:
                    self.send_json(200, {"success": True, "scenario": scen})
                else:
                    self.send_json(404, {"success": False, "error": "Configurazione non trovata o accesso negato."})
                return

        # Inoltro Ibrido: Se su Render, inoltra le richieste API e le mappe alla potente VPS Oracle
        if ORACLE_BACKEND_URL and (path.startswith("/api/") or path.startswith("/output/")):
            if self.proxy_to_oracle(ORACLE_BACKEND_URL):
                return

        if path in ("/robots.txt", "/llms.txt"):
            txt_file = "robots.txt" if path == "/robots.txt" else "llms.txt"
            robots_path = os.path.join(WEB_DIR, txt_file)
            if os.path.exists(robots_path):
                with open(robots_path, "rb") as f:
                    data = f.read()
                self.send_response(200)
                self.send_header("Content-Type", "text/plain; charset=utf-8")
                self.send_header("Content-Length", str(len(data)))
                self.end_headers()
                self.wfile.write(data)
                return

        elif path == "/ads.txt":
            ads_path = os.path.join(WEB_DIR, "ads.txt")
            if os.path.exists(ads_path):
                with open(ads_path, "r", encoding="utf-8") as f:
                    txt = f.read()
                pub_id = os.environ.get("ADSENSE_PUB_ID", "").strip()
                if pub_id:
                    clean_pub = pub_id.replace("ca-pub-", "pub-")
                    txt = txt.replace("pub-XXXXXXXXXXXXXXXX", clean_pub)
                data = txt.encode("utf-8")
                self.send_response(200)
                self.send_header("Content-Type", "text/plain; charset=utf-8")
                self.send_header("Content-Length", str(len(data)))
                self.end_headers()
                self.wfile.write(data)
                return

        elif path in ("/sitemap.xml", "/sitemap-main.xml", "/BingSiteAuth.xml"):
            xml_name = "BingSiteAuth.xml" if path == "/BingSiteAuth.xml" else "sitemap.xml"
            sitemap_path = os.path.join(WEB_DIR, xml_name)
            if os.path.exists(sitemap_path):
                with open(sitemap_path, "rb") as f:
                    data = f.read()
                self.send_response(200)
                self.send_header("Content-Type", "application/xml; charset=utf-8")
                self.send_header("Content-Length", str(len(data)))
                self.end_headers()
                self.wfile.write(data)
                return

        seo_routes = {
            "/cvrp": {
                "tab": "tab-cvrp",
                "title": "CVRP Ottimizzazione Percorsi Logistica & Corrieri — OR-Route",
                "desc": "Solutore MILP gratuito per il Capacitated Vehicle Routing Problem (CVRP): ottimizza consegne, portate furgoni e km della flotta su mappa OpenStreetMap.",
                "title_en": "CVRP Fleet Delivery & Logistics Route Optimizer — OR-Route",
                "desc_en": "Free MILP solver for the Capacitated Vehicle Routing Problem (CVRP): optimize deliveries, truck capacities, and fleet mileage on OpenStreetMap."
            },
            "/vrptw": {
                "tab": "tab-vrptw",
                "title": "VRPTW Ottimizzazione Consegne con Fasce Orarie Tassative — OR-Route",
                "desc": "Pianifica rotte con vincoli di orario (Vehicle Routing Problem with Time Windows - VRPTW), slot di scarico GDO e tempi di servizio.",
                "title_en": "VRPTW Route Optimization with Time Windows — OR-Route",
                "desc_en": "Optimize delivery routes with strict time windows (VRPTW), loading dock slots, and service durations using exact MILP algorithms."
            },
            "/carp": {
                "tab": "tab-carp",
                "title": "CARP Ottimizzazione Raccolta Rifiuti Porta a Porta & Spazzamento — OR-Route",
                "desc": "Modello Capacitated Arc Routing Problem (CARP) per igiene urbana RSU, raccolta rifiuti porta a porta e spazzamento stradale con grafo OpenStreetMap.",
                "title_en": "CARP Waste Collection & Street Sweeping Arc Routing — OR-Route",
                "desc_en": "Capacitated Arc Routing Problem (CARP) MILP solver for door-to-door waste collection, street sweeping, and municipal services on OpenStreetMap."
            },
            "/ev-vrp": {
                "tab": "tab-intermediate",
                "title": "EV-VRP Ottimizzazione Flotte Elettriche & Soste Ricarica/Scarico — OR-Route",
                "desc": "Pianificazione matematica per veicoli commerciali elettrici (EV-VRP) con colonnine di ricarica intermedie e mezzi RSU con impianti intermedi.",
                "title_en": "EV-VRP Electric Fleet & Intermediate Facility Routing — OR-Route",
                "desc_en": "Mathematical route optimization for electric commercial fleets (EV-VRP) with intermediate charging stations and unloading facilities."
            },
            "/vrppd": {
                "tab": "tab-vrppd",
                "title": "VRPPD Ottimizzazione Ritiri e Consegne Accoppiati (Pickup & Delivery) — OR-Route",
                "desc": "Solutore Vehicle Routing Problem with Pickup and Delivery (VRPPD) con vincoli di accoppiamento veicolo e precedenza ritiro-consegna.",
                "title_en": "VRPPD Pickup and Delivery Route Optimization — OR-Route",
                "desc_en": "Exact Vehicle Routing Problem with Pickup and Delivery (VRPPD) solver with paired vehicle assignment and pickup-before-delivery precedence."
            },
            "/mdvrp": {
                "tab": "tab-mdvrp",
                "title": "MDVRP Ottimizzazione Flotte Multi-Deposito & Multi-Magazzino — OR-Route",
                "desc": "Modello Multi-Depot Vehicle Routing Problem (MDVRP) per assegnare i clienti al polo logistico ottimale e pianificare flotte distribuite.",
                "title_en": "MDVRP Multi-Depot Vehicle Routing Optimizer — OR-Route",
                "desc_en": "Multi-Depot Vehicle Routing Problem (MDVRP) solver to assign customers to optimal depots and plan distributed multi-hub fleets."
            },
            "/pcarp": {
                "tab": "tab-pcarp",
                "title": "PCARP Pianificazione Raccolta Differenziata Settimanale Multi-Giorno — OR-Route",
                "desc": "Modello Periodic Capacitated Arc Routing Problem (PCARP) per calendari settimanali di raccolta differenziata porta a porta (Lun-Sab).",
                "title_en": "PCARP Periodic Multi-Day Waste Collection Scheduling — OR-Route",
                "desc_en": "Periodic Capacitated Arc Routing Problem (PCARP) MILP model for weekly multi-day door-to-door recycling and municipal schedules."
            },
            "/carptw": {
                "tab": "tab-carptw",
                "title": "CARPTW Servizi Stradali con Finestre Orarie, ZTL e Scuole — OR-Route",
                "desc": "Ottimizzazione archi stradali con vincoli orari tassativi (CARPTW) per centri storici, varchi ZTL, mercati rionali e zone scolastiche.",
                "title_en": "CARPTW Arc Routing with Time Windows & Restricted Zones — OR-Route",
                "desc_en": "Capacitated Arc Routing with Time Windows (CARPTW) for historic centers, restricted traffic zones, markets, and school areas."
            },
            "/carpif": {
                "tab": "tab-carpif",
                "title": "CARPIF Igiene Urbana con Impianti Intermedi TMB e Discariche — OR-Route",
                "desc": "Modello Arc Routing con Intermediate Facilities (CARPIF) per rotazioni multi-viaggio dei compattatori verso impianti TMB e stazioni di trasferimento.",
                "title_en": "CARPIF Urban Waste Routing with Intermediate Facilities — OR-Route",
                "desc_en": "Capacitated Arc Routing with Intermediate Facilities (CARPIF) for multi-trip waste truck rotations to transfer stations and landfills."
            },
            "/dcarp": {
                "tab": "tab-dcarp",
                "title": "DCARP Routing Dinamico in Tempo Reale & Gestione Imprevisti Flotta — OR-Route",
                "desc": "Algoritmo Dynamic CARP (DCARP) per ricalcolo istantaneo dei percorsi in caso di guasti meccanici, strade interrotte o chiamate urgenti.",
                "title_en": "DCARP Real-Time Dynamic Arc Routing & Fleet Recovery — OR-Route",
                "desc_en": "Dynamic CARP (DCARP) algorithm for real-time fleet re-routing during vehicle breakdowns, road closures, or urgent service calls."
            },
            "/faq": {
                "tab": "tab-faq",
                "title": "Dispensa Matematica MILP, Manuale Operativo & FAQ — OR-Route",
                "desc": "Formulazioni matematiche MILP, guida pratica all'uso dei 10 modelli di Ricerca Operativa (CVRP, VRPTW, CARP, PCARP) e domande frequenti.",
                "title_en": "MILP Mathematical Formulations, User Manual & FAQ — OR-Route",
                "desc_en": "Complete MILP mathematical formulations, practical guide to all 10 Operations Research routing models (CVRP, VRPTW, CARP, PCARP), and FAQ."
            }
        }

        norm_path = path.rstrip("/") or "/"
        redir = self._legacy_redirect_target(norm_path, parsed.query)
        if redir:
            self.send_response(301)
            self.send_header("Location", redir)
            self.end_headers()
            return

        qs = urllib.parse.parse_qs(parsed.query)
        is_en = qs.get("lang", [""])[0].lower() == "en"
        site_url = os.environ.get("OR_ROUTE_SITE_URL", "https://or-route.com").rstrip("/")

        if norm_path == "/" or norm_path in seo_routes:
            index_path = os.path.join(WEB_DIR, "index.html")
            if os.path.exists(index_path):
                with open(index_path, "r", encoding="utf-8") as f:
                    html = f.read()

                ga_id = os.environ.get("GA_MEASUREMENT_ID", "").strip()
                if ga_id:
                    html = html.replace('"G-XXXXXXXXXX"', json.dumps(ga_id))

                base_url = f"{site_url}/" if norm_path == "/" else f"{site_url}{norm_path}"
                canonical_url = base_url

                if is_en:
                    html = html.replace('<html lang="it">', '<html lang="en">', 1)

                if norm_path in seo_routes:
                    route_meta = seo_routes[norm_path]
                    page_title = route_meta["title_en"] if is_en else route_meta["title"]
                    page_desc = route_meta["desc_en"] if is_en else route_meta["desc"]
                    html = html.replace(
                        "<title>OR-Route &mdash; Modelli di Ricerca Operativa &amp; Ottimizzazione Flotte Aziendali (CVRP, VRPTW, CARP)</title>",
                        f"<title>{page_title}</title>"
                    )
                    html = html.replace(
                        'content="Piattaforma di Ricerca Operativa e solutori matematici MILP per ottimizzare percorsi stradali, raccolta rifiuti RSU e logistica flotte aziendali (CVRP, VRPTW, CARP, PCARP, CARPTW, EV-VRP, VRPPD, MDVRP) su mappe OpenStreetMap."',
                        f'content="{page_desc}"'
                    )
                    html = html.replace(
                        '<meta property="og:title" content="OR-Route — Piattaforma di Ricerca Operativa &amp; Ottimizzazione Flotte">',
                        f'<meta property="og:title" content="{page_title}">'
                    )
                    html = html.replace(
                        '<meta property="og:description" content="Ottimizza percorsi logistici, raccolta rifiuti RSU e flotte elettriche con 10 modelli matematici MILP (CVRP, VRPTW, CARP, PCARP, EV-VRP, MDVRP) e grafo viario OpenStreetMap.">',
                        f'<meta property="og:description" content="{page_desc}">'
                    )
                    html = html.replace(
                        '<meta name="twitter:title" content="OR-Route — Ricerca Operativa &amp; Ottimizzazione Flotte Aziendali">',
                        f'<meta name="twitter:title" content="{page_title}">'
                    )
                    html = html.replace(
                        '<meta name="twitter:description" content="10 solutori matematici MILP (CVRP, VRPTW, CARP, PCARP, EV-VRP, MDVRP, DCARP) con importazione stradario OpenStreetMap e calcolo ROI/CO2.">',
                        f'<meta name="twitter:description" content="{page_desc}">'
                    )
                    # Attivazione lato server (SSR) della sezione del modello richiesto
                    target_tab = route_meta["tab"]
                    html = html.replace('<section id="tab-selector">', '<section id="tab-selector" style="display: none;">', 1)
                    html = html.replace(f'<section id="{target_tab}" style="display: none;">', f'<section id="{target_tab}">', 1)
                    tab_script = f'\n  <script>window.__INITIAL_SEO_TAB__ = "{target_tab}";</script>'
                else:
                    if is_en:
                        html = html.replace(
                            "<title>OR-Route &mdash; Modelli di Ricerca Operativa &amp; Ottimizzazione Flotte Aziendali (CVRP, VRPTW, CARP)</title>",
                            "<title>OR-Route &mdash; Operations Research &amp; Fleet Route Optimization Platform (CVRP, VRPTW, CARP)</title>"
                        )
                        html = html.replace(
                            'content="Piattaforma di Ricerca Operativa e solutori matematici MILP per ottimizzare percorsi stradali, raccolta rifiuti RSU e logistica flotte aziendali (CVRP, VRPTW, CARP, PCARP, CARPTW, EV-VRP, VRPPD, MDVRP) su mappe OpenStreetMap."',
                            'content="Free Operations Research platform with 10 exact MILP mathematical solvers (CVRP, VRPTW, CARP, PCARP, CARPTW, EV-VRP, VRPPD, MDVRP) and OpenStreetMap road graphs."'
                        )
                    tab_script = ""

                html = html.replace(
                    '<link rel="canonical" href="https://or-route.com/">',
                    f'<link rel="canonical" href="{canonical_url}">{tab_script}',
                    1
                )
                html = html.replace(
                    '<meta property="og:url" content="https://or-route.com/">',
                    f'<meta property="og:url" content="{canonical_url}">',
                    1
                )

                self.send_response(200)
                self.send_header("Content-Type", "text/html; charset=utf-8")
                self.end_headers()
                self.wfile.write(html.encode("utf-8"))
                return

        elif norm_path == "/contatti":
            contact_path = os.path.join(WEB_DIR, "contatti.html")
            if os.path.exists(contact_path):
                with open(contact_path, "r", encoding="utf-8") as f:
                    html = f.read()
                ga_id = os.environ.get("GA_MEASUREMENT_ID", "").strip()
                if ga_id:
                    html = html.replace('"G-XXXXXXXXXX"', json.dumps(ga_id))
                if is_en:
                    html = html.replace('<html lang="it">', '<html lang="en">', 1)
                    html = html.replace(
                        "<title>Contatti, Assistenza &amp; Suggerimenti &mdash; OR-Route</title>",
                        "<title>Contact, Support &amp; Suggestions &mdash; OR-Route</title>"
                    )
                    html = html.replace(
                        'content="Invia le tue richieste, segnalazioni o suggerimenti per la piattaforma OR-Route di Ricerca Operativa e ottimizzazione flotte aziendali."',
                        'content="Send inquiries, technical support requests, or feature suggestions to the OR-Route Operations Research and fleet optimization platform team."'
                    )
                self.send_response(200)
                self.send_header("Content-Type", "text/html; charset=utf-8")
                self.end_headers()
                self.wfile.write(html.encode("utf-8"))
                return

        elif norm_path == "/privacy":
            privacy_path = os.path.join(WEB_DIR, "privacy.html")
            if os.path.exists(privacy_path):
                with open(privacy_path, "r", encoding="utf-8") as f:
                    html = f.read()
                self.send_response(200)
                self.send_header("Content-Type", "text/html; charset=utf-8")
                self.end_headers()
                self.wfile.write(html.encode("utf-8"))
                return

        elif norm_path in ("/chi-siamo", "/termini", "/guide"):
            page_file = self._safe_web_file(norm_path + ".html")
            if page_file:
                with open(page_file, "rb") as f:
                    data = f.read()
                self.send_response(200)
                self.send_header("Content-Type", "text/html; charset=utf-8")
                self.send_header("Content-Length", str(len(data)))
                self.end_headers()
                self.wfile.write(data)
                return

        elif norm_path.startswith("/guide/") and not norm_path.startswith("/guide/img/"):
            guide_file = self._safe_web_file(norm_path + ".html")
            if guide_file:
                with open(guide_file, "rb") as f:
                    data = f.read()
                self.send_response(200)
                self.send_header("Content-Type", "text/html; charset=utf-8")
                self.send_header("Content-Length", str(len(data)))
                self.end_headers()
                self.wfile.write(data)
                return

        elif path == "/api/config":
            cfg = load_config()
            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.end_headers()
            self.wfile.write(json.dumps(cfg).encode("utf-8"))
            return

        elif path == "/api/cvrp/config":
            cfg = load_cvrp_config()
            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.end_headers()
            self.wfile.write(json.dumps(cfg).encode("utf-8"))
            return

        elif path == "/api/vrptw/config":
            cfg = load_vrptw_config()
            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.end_headers()
            self.wfile.write(json.dumps(cfg).encode("utf-8"))
            return

        elif path == "/api/ev_vrp/config":
            cfg = load_ev_vrp_config()
            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.end_headers()
            self.wfile.write(json.dumps(cfg).encode("utf-8"))
            return

        elif path == "/api/vrppd/config":
            cfg = load_vrppd_config()
            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.end_headers()
            self.wfile.write(json.dumps(cfg).encode("utf-8"))
            return

        elif path == "/api/mdvrp/config":
            cfg = load_mdvrp_config()
            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.end_headers()
            self.wfile.write(json.dumps(cfg).encode("utf-8"))
            return

        elif path == "/api/pcarp/config":
            cfg = load_pcarp_config()
            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.end_headers()
            self.wfile.write(json.dumps(cfg).encode("utf-8"))
            return

        elif path == "/api/carptw/config":
            cfg = load_carptw_config()
            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.end_headers()
            self.wfile.write(json.dumps(cfg).encode("utf-8"))
            return

        elif path == "/api/carpif/config":
            cfg = load_carpif_config()
            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.end_headers()
            self.wfile.write(json.dumps(cfg).encode("utf-8"))
            return

        elif path == "/api/dcarp/config":
            cfg = load_dcarp_config()
            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.end_headers()
            self.wfile.write(json.dumps(cfg).encode("utf-8"))
            return

        elif path == "/api/models-info":
            info = {
                "models": [
                    {
                        "id": "cvrp",
                        "title": "CVRP - Capacitated Vehicle Routing Problem",
                        "target": "Distribuzione Merci, Logistica & Corrieri Espresso",
                        "description": "Ottimizza le consegne da un magazzino centrale a clienti sparsi rispettando il carico massimo di furgoni e camion.",
                        "typical_savings": "15% - 25% km e carburante",
                        "constraints": ["Portata massima (kg o colli)", "Visita univoca cliente", "Eliminazione sottogiri MTZ"]
                    },
                    {
                        "id": "vrptw",
                        "title": "VRPTW - Vehicle Routing with Time Windows",
                        "target": "Consegne con Finestre Orarie Tassative (GDO, Farmaci, Servizi Tecnici)",
                        "description": "Pianifica i viaggi rispettando gli orari di apertura dei clienti, gli slot di scarico e i tempi di servizio sul posto.",
                        "typical_savings": "20% - 30% tempi di attesa e ritardi",
                        "constraints": ["Finestre orarie [a_i, b_i]", "Tempi di scarico/servizio", "Capacità veicolo"]
                    },
                    {
                        "id": "carp",
                        "title": "CARP - Capacitated Arc Routing Problem",
                        "target": "Servizi a Rete Stradale: Raccolta Rifiuti Porta a Porta, Spazzamento, Sgombero Neve",
                        "description": "Minimizza i transiti a vuoto (deadheading) quando il servizio deve essere svolto lungo gli archi/strade anziché a singoli nodi.",
                        "typical_savings": "18% - 32% percorsi a vuoto eliminati",
                        "constraints": ["Copertura strade richieste", "Bilancio gradi viari", "Single-Commodity Flow per capacità"]
                    },
                    {
                        "id": "wcvrptw-if",
                        "title": "WCVRPTW-IF / EV-VRP - Routing con Scarichi Intermedi o Ricarica Elettrica",
                        "target": "Flotte Pesanti RSU (Scarichi intermedi) o Flotte Elettriche Commerciali (Ricarica)",
                        "description": "Permette ai mezzi di svuotare il carico in discariche/inceneritori o effettuare ricariche rapide prima di rientrare al deposito.",
                        "typical_savings": "Ottimizzazione cicli intermedi e costi energia",
                        "constraints": ["Azzeramento/ripristino capacità a nodi intermedi", "Finestre orarie impianti"]
                    },
                    {
                        "id": "vrppd",
                        "title": "VRPPD - Vehicle Routing with Pickup and Delivery",
                        "target": "Corrieri Espresso, Ritiro e Consegna Nello Stesso Viaggio, Servizi a Chiamata",
                        "description": "Modella richieste congiunte di ritiro da un mittente e consegna a un destinatario lungo la stessa rotta con vincolo di precedenza.",
                        "typical_savings": "25% - 40% km rispetto a ritiri e consegne separati",
                        "constraints": ["Accoppiamento veicolo", "Precedenza Ritiro -> Consegna", "Capacità dinamica a bordo"]
                    },
                    {
                        "id": "mdvrp",
                        "title": "MDVRP - Multi-Depot Vehicle Routing Problem",
                        "target": "Aziende con Più Magazzini, Depositi o Cantieri Logistici Sul Territorio",
                        "description": "Ottimizza l'assegnazione di ciascun cliente al deposito più conveniente e pianifica i viaggi di ciascuna flotta periferica.",
                        "typical_savings": "18% - 28% km complessivi per aziende multi-sito",
                        "constraints": ["Home depot di partenza e rientro", "Assegnazione congiunta deposito-cliente", "Portata per mezzo"]
                    },
                    {
                        "id": "pcarp",
                        "title": "PCARP - Periodic Capacitated Arc Routing Problem",
                        "target": "Raccolta Rifiuti Differenziata su Calendario Settimanale Multi-Giorno",
                        "description": "Pianifica i percorsi settimanali bilanciando la flotta tra giorni alterni e frazioni differenziate (Umido, Carta, Plastica, Secco, Vetro).",
                        "typical_savings": "20% - 35% saturazione uniforme flotta su 6 giorni",
                        "constraints": ["Calendario multi-periodo Lun-Sab", "Frequenze per via e frazione", "Bilanciamento carichi giornalieri"]
                    },
                    {
                        "id": "carptw",
                        "title": "CARPTW - Arc Routing con Finestre Orarie Tassative su Vie",
                        "target": "Servizi Stradali in ZTL, Centri Storici, Aree Mercatali e Zone Scolastiche",
                        "description": "Garantisce il servizio su archi stradali rispettando fasce orarie stringenti (es. prima dell'orario scolastico o varchi ZTL).",
                        "typical_savings": "100% conformità oraria, 0 sanzioni ZTL",
                        "constraints": ["Finestre orarie [ready, due] su archi", "Tempi di attesa", "Sequenziamento cronologico"]
                    },
                    {
                        "id": "carpif",
                        "title": "CARPIF - Arc Routing con Impianti Intermedi TMB/Discariche",
                        "target": "Igiene Urbana con Stazioni di Trasferimento, TMB, Discariche e Silos Sale",
                        "description": "Permette ai compattatori di svuotare il carico in strutture intermedie e ripartire per più corse nello stesso turno, abbattendo mezzi fisici e km a vuoto.",
                        "typical_savings": "30% - 50% compattatori fisici attivati in meno",
                        "constraints": ["Reset capacità presso nodi IF", "Durata massima turno", "Multi-trip con scarichi intermedi"]
                    },
                    {
                        "id": "dcarp",
                        "title": "DCARP - Dynamic CARP & Gestione Imprevisti in Tempo Reale",
                        "target": "Centrale Operativa Real-Time: Vie Urgenti, Strade Interrotte, Guasti Meccanici",
                        "description": "Algoritmo reattivo a 'Compiti Virtuali' che congela lo stato operativo al momento dell'evento e ricalcola all'istante l'itinerario ottimale.",
                        "typical_savings": "Re-routing istantaneo in tempo reale, continuità 100% di servizio",
                        "constraints": ["Origini virtuali con capacità residua", "Bypass strade interrotte", "Riassegnazione rapida carichi orfani"]
                    }
                ]
            }
            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.end_headers()
            self.wfile.write(json.dumps(info).encode("utf-8"))
            return

        elif path in ("/output/percorso_raccolta.html", "/percorso_raccolta.html"):
            if os.path.exists(OUTPUT_MAP_PATH):
                self.send_response(200)
                self.send_header("Content-Type", "text/html; charset=utf-8")
                self.end_headers()
                with open(OUTPUT_MAP_PATH, "rb") as f:
                    self.wfile.write(f.read())
                return

        # Fallback file statici SOLO da WEB_DIR (bloccati dotfile, path traversal e file backend)
        local_file = self._safe_web_file(path)
        if local_file:
            content_type = "application/octet-stream"
            if local_file.endswith(".html"):
                content_type = "text/html; charset=utf-8"
            elif local_file.endswith(".css"):
                content_type = "text/css; charset=utf-8"
            elif local_file.endswith(".js"):
                content_type = "application/javascript; charset=utf-8"
            elif local_file.endswith(".json"):
                content_type = "application/json; charset=utf-8"
            elif local_file.endswith(".png"):
                content_type = "image/png"
            elif local_file.endswith((".jpg", ".jpeg")):
                content_type = "image/jpeg"
            elif local_file.endswith(".svg"):
                content_type = "image/svg+xml"
            elif local_file.endswith(".ico"):
                content_type = "image/x-icon"

            self.send_response(200)
            self.send_header("Content-Type", content_type)
            self.end_headers()
            with open(local_file, "rb") as f:
                self.wfile.write(f.read())
            return

        self.send_response(404)
        self.send_header("Content-Type", "text/plain; charset=utf-8")
        self.end_headers()
        self.wfile.write(b"404 Not Found")
        return

    def do_POST(self):
        if not self.check_auth():
            self.require_auth()
            return

        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path
        length = int(self.headers.get("Content-Length", 0))
        raw_body = self.rfile.read(length) if length > 0 else b""
        body = raw_body.decode("utf-8") if raw_body else "{}"


        # --------------------- INVIO CONTATTI & SUGGERIMENTI ---------------------
        if path == "/api/contact":
            try:
                data = json.loads(body)
                name = data.get("name", "").strip()
                email = data.get("email", "").strip()
                category = data.get("category", "").strip()
                company = data.get("company", "").strip()
                model_ref = data.get("model", "").strip()
                subject = data.get("subject", "").strip()
                message = data.get("message", "").strip()

                if not email or not message:
                    self.send_json(400, {"success": False, "error": "Email e messaggio sono campi obbligatori."})
                    return

                contact_entry = {
                    "timestamp": datetime.datetime.now().isoformat(),
                    "name": name,
                    "email": email,
                    "company": company,
                    "category": category,
                    "model_ref": model_ref,
                    "subject": subject,
                    "message": message,
                    "target_email": "or.route2026@gmail.com"
                }

                submissions_file = os.path.join(BASE_DIR, "data", "contact_submissions.json")
                os.makedirs(os.path.dirname(submissions_file), exist_ok=True)
                existing = []
                if os.path.exists(submissions_file):
                    try:
                        with open(submissions_file, "r", encoding="utf-8") as f:
                            existing = json.load(f)
                    except Exception:
                        existing = []
                existing.append(contact_entry)
                with open(submissions_file, "w", encoding="utf-8") as f:
                    json.dump(existing, f, indent=2, ensure_ascii=False)

                self.send_json(200, {
                    "success": True,
                    "message": "Richiesta registrata con successo e archiviata per or.route2026@gmail.com"
                })
            except Exception as e:
                self.send_json(500, {"success": False, "error": f"Errore interno registrazione richiesta: {e}"})
            return

        # --------------------- AUTH & SCENARI UTENTE (LOCALE SQLITE) ---------------------
        elif path == "/api/auth/register":
            try:
                data = json.loads(body)
                token, user_dict, err = auth_db.register_user(
                    data.get("username"),
                    data.get("password"),
                    data.get("email")
                )
                if err:
                    self.send_json(400, {"success": False, "error": err})
                else:
                    self.send_json(200, {"success": True, "token": token, "user": user_dict, "message": "Registrazione completata con successo!"})
            except Exception as e:
                self.send_json(500, {"success": False, "error": f"Errore interno registrazione: {e}"})
            return

        elif path == "/api/auth/login":
            try:
                data = json.loads(body)
                token, user_dict, err = auth_db.login_user(
                    data.get("username"),
                    data.get("password")
                )
                if err:
                    self.send_json(401, {"success": False, "error": err})
                else:
                    self.send_json(200, {"success": True, "token": token, "user": user_dict, "message": "Accesso effettuato con successo!"})
            except Exception as e:
                self.send_json(500, {"success": False, "error": f"Errore interno login: {e}"})
            return

        elif path == "/api/auth/logout":
            token = self.get_auth_token()
            if token:
                auth_db.logout_token(token)
            self.send_json(200, {"success": True, "message": "Sessione chiusa con successo."})
            return

        elif path == "/api/scenarios":
            user = self.get_auth_user()
            if not user:
                self.send_json(401, {"success": False, "error": "Accedi per salvare le tue configurazioni personali."})
                return
            try:
                data = json.loads(body)
                name = data.get("name") or "Nuova Configurazione"
                model_type = data.get("model_type") or "carp"
                cfg = data.get("config") or {}
                desc = data.get("description")
                scen_id = auth_db.create_scenario(user["id"], name, model_type, cfg, desc)
                self.send_json(200, {
                    "success": True,
                    "id": scen_id,
                    "message": f"Configurazione '{name}' salvata con successo nel tuo profilo!"
                })
            except Exception as e:
                self.send_json(500, {"success": False, "error": f"Errore salvataggio configurazione: {e}"})
            return

        elif path.startswith("/api/scenarios/") and path.endswith("/update"):
            user = self.get_auth_user()
            if not user:
                self.send_json(401, {"success": False, "error": "Accedi per aggiornare le configurazioni."})
                return
            parts = path.strip("/").split("/")
            if len(parts) >= 3 and parts[2].isdigit():
                scen_id = int(parts[2])
                try:
                    data = json.loads(body)
                    ok = auth_db.update_scenario(
                        scen_id,
                        user["id"],
                        name=data.get("name"),
                        description=data.get("description"),
                        config=data.get("config")
                    )
                    if ok:
                        self.send_json(200, {"success": True, "message": "Configurazione aggiornata con successo!"})
                    else:
                        self.send_json(404, {"success": False, "error": "Configurazione non trovata o non autorizzata."})
                except Exception as e:
                    self.send_json(500, {"success": False, "error": str(e)})
                return

        elif path.startswith("/api/scenarios/") and path.endswith("/delete"):
            user = self.get_auth_user()
            if not user:
                self.send_json(401, {"success": False, "error": "Accedi per eliminare le configurazioni."})
                return
            parts = path.strip("/").split("/")
            if len(parts) >= 3 and parts[2].isdigit():
                scen_id = int(parts[2])
                ok = auth_db.delete_scenario(scen_id, user["id"])
                if ok:
                    self.send_json(200, {"success": True, "message": "Configurazione eliminata con successo!"})
                else:
                    self.send_json(404, {"success": False, "error": "Configurazione non trovata o non autorizzata."})
                return

        # Inoltro Ibrido: Se su Render, inoltra le richieste di calcolo pesante alla VPS Oracle
        if ORACLE_BACKEND_URL and path.startswith("/api/"):
            if self.proxy_to_oracle(ORACLE_BACKEND_URL, raw_body):
                return

        # --------------------- CARP ENDPOINTS ---------------------
        if path == "/api/config":
            try:
                data = json.loads(body)
                if not isinstance(data, dict) or not data.get("streets"):
                    raise ValueError("Configurazione CARP non valida: mancano le tratte stradali ('streets').")
                save_config(data)
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(json.dumps({"success": True, "message": "Configurazione CARP salvata."}).encode("utf-8"))
            except Exception as e:
                import traceback
                traceback.print_exc()
                print(f"[SERVER] ERRORE /api/config: {e}", flush=True)
                self.send_response(400)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(json.dumps({"success": False, "error": str(e)}).encode("utf-8"))
            return
        elif path == "/api/cvrp/config":
            try:
                data = json.loads(body)
                save_cvrp_config(data)
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(json.dumps({"success": True, "message": "Configurazione CVRP salvata."}).encode("utf-8"))
            except Exception as e:
                self.send_response(400)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(json.dumps({"success": False, "error": str(e)}).encode("utf-8"))
            return

        elif path == "/api/vrptw/config":
            try:
                data = json.loads(body)
                save_vrptw_config(data)
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(json.dumps({"success": True, "message": "Configurazione VRPTW salvata."}).encode("utf-8"))
            except Exception as e:
                self.send_response(400)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(json.dumps({"success": False, "error": str(e)}).encode("utf-8"))
            return

        elif path == "/api/ev_vrp/config":
            try:
                data = json.loads(body)
                save_ev_vrp_config(data)
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(json.dumps({"success": True, "message": "Configurazione EV-VRP salvata."}).encode("utf-8"))
            except Exception as e:
                self.send_response(400)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(json.dumps({"success": False, "error": str(e)}).encode("utf-8"))
            return

        elif path == "/api/reset":
            save_config(DEFAULT_CONFIG)
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            self.wfile.write(json.dumps({"success": True, "config": DEFAULT_CONFIG}).encode("utf-8"))
            return

        elif path == "/api/import_osm":
            try:
                from import_map import import_osm_by_place, import_osm_by_point
                req = json.loads(body)
                place = req.get("place")
                lat = req.get("lat")
                lon = req.get("lon")
                dist = int(req.get("dist", 600))
                max_streets = int(req.get("max_streets", 0))
                demand_per_meter = float(req.get("demand_per_meter", 1.5))

                depot_query = req.get("depot_query") or req.get("depot")
                depot_lat = req.get("depot_lat")
                depot_lon = req.get("depot_lon")

                if place:
                    d_lat = float(depot_lat) if depot_lat is not None and str(depot_lat).strip() != "" else None
                    d_lon = float(depot_lon) if depot_lon is not None and str(depot_lon).strip() != "" else None
                    new_cfg = import_osm_by_place(place, depot_lat=d_lat, depot_lon=d_lon, depot_query=depot_query, demand_per_meter=demand_per_meter, max_streets=max_streets)
                elif lat is not None and lon is not None:
                    new_cfg = import_osm_by_point(float(lat), float(lon), dist_meters=dist, demand_per_meter=demand_per_meter)
                    new_cfg["place_name"] = f"Area GPS ({float(lat):.4f}, {float(lon):.4f})"
                else:
                    raise ValueError("Specificare un toponimo o coordinate GPS.")

                # Se l'utente aveva già una flotta configurata con capacità compatibile col nuovo scenario, preservala!
                old_cfg = load_config()
                if old_cfg.get("vehicles"):
                    old_fleet_cap = sum(float(v.get("capacity_kg", 0)) for v in old_cfg["vehicles"])
                    total_req_cap = sum(float(s.get("demand_kg", 0)) for s in new_cfg.get("streets", []))
                    if total_req_cap * 1.05 <= old_fleet_cap <= max(9000.0, total_req_cap * 1.6):
                        new_cfg["vehicles"] = old_cfg["vehicles"]

                save_config(new_cfg)
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(json.dumps({"success": True, "config": new_cfg}).encode("utf-8"))
            except Exception as e:
                import traceback
                traceback.print_exc()
                print(f"[SERVER] ERRORE in /api/import_osm: {e}", flush=True)
                self.send_response(500)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(json.dumps({"success": False, "error": str(e), "traceback": traceback.format_exc()}).encode("utf-8"))
            return

        elif path == "/api/filter_sector":
            try:
                from import_map import convert_networkx_to_carp_config
                cfg = load_config()
                req_data = json.loads(body) if body else {}
                max_s = int(req_data.get("max_streets", 30))
                G = build_graph_from_config(cfg)
                new_cfg = convert_networkx_to_carp_config(
                    G, 
                    depot_node_id=0, 
                    exact_depot_lat=cfg.get("depot_info", {}).get("exact_lat"),
                    exact_depot_lon=cfg.get("depot_info", {}).get("exact_lon"),
                    depot_address=cfg.get("depot_info", {}).get("address"),
                    max_streets=max_s,
                    place_name=cfg.get("place_name"),
                    urban_centers=cfg.get("urban_centers")
                )
                old_vehicles = cfg.get("vehicles", [])
                old_cap = sum(float(v.get("capacity_kg", 0)) for v in old_vehicles)
                req_cap = sum(float(s.get("demand_kg", 0)) for s in new_cfg.get("streets", []))
                if old_vehicles and req_cap * 1.05 <= old_cap <= max(9000.0, req_cap * 1.8):
                    new_cfg["vehicles"] = old_vehicles
                save_config(new_cfg)
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(json.dumps({"success": True, "config": new_cfg}).encode("utf-8"))
            except Exception as e:
                import traceback
                traceback.print_exc()
                print(f"[SERVER] ERRORE in /api/filter_sector: {e}", flush=True)
                self.send_response(500)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(json.dumps({"success": False, "error": str(e)}).encode("utf-8"))
            return

        elif path == "/api/crop_sector_by_capacity":
            try:
                from import_map import crop_sector_by_capacity, convert_networkx_to_carp_config
                cfg = load_config()
                req_data = json.loads(body) if body else {}
                target_cap = float(req_data.get("target_capacity_kg", 9000.0))
                G = build_graph_from_config(cfg)
                G_cropped = crop_sector_by_capacity(
                    G,
                    depot_node_id=0,
                    max_capacity_kg=target_cap,
                    urban_centers=cfg.get("urban_centers")
                )
                new_cfg = convert_networkx_to_carp_config(
                    G_cropped, 
                    depot_node_id=0, 
                    exact_depot_lat=cfg.get("depot_info", {}).get("exact_lat"),
                    exact_depot_lon=cfg.get("depot_info", {}).get("exact_lon"),
                    depot_address=cfg.get("depot_info", {}).get("address"),
                    max_streets=0,
                    place_name=cfg.get("place_name"),
                    urban_centers=cfg.get("urban_centers")
                )
                # Conserva la flotta corrente dell'utente
                new_cfg["vehicles"] = cfg.get("vehicles", new_cfg.get("vehicles"))
                save_config(new_cfg)
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(json.dumps({"success": True, "config": new_cfg}).encode("utf-8"))
            except Exception as e:
                import traceback
                traceback.print_exc()
                print(f"[SERVER] ERRORE in /api/crop_sector_by_capacity: {e}", flush=True)
                self.send_response(500)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(json.dumps({"success": False, "error": str(e)}).encode("utf-8"))
            return

        elif path == "/api/split_sector_days":
            try:
                import math
                cfg = load_config()
                req_data = json.loads(body) if body else {}
                num_days = max(1, min(6, int(req_data.get("days", 1))))
                streets = cfg.get("streets", [])
                nodes = {n["id"]: n for n in cfg.get("nodes", [])}
                depot = cfg.get("depot_info", {})
                d_lat = float(depot.get("exact_lat") or (cfg.get("nodes", [{}])[0].get("lat", 45.46)))
                d_lon = float(depot.get("exact_lon") or (cfg.get("nodes", [{}])[0].get("lon", 9.19)))

                # Identifica le vie raccoglibili
                collectible = []
                for s in streets:
                    if s.get("id") == "R0" or "raccordo" in (s.get("name") or "").lower():
                        s["day"] = "ALL"
                        continue
                    # Calcola centroide della via
                    u_n = nodes.get(s.get("u"), {})
                    v_n = nodes.get(s.get("v"), {})
                    if s.get("geometry") and len(s["geometry"]) > 0:
                        c_lat = sum(p[0] for p in s["geometry"]) / len(s["geometry"])
                        c_lon = sum(p[1] for p in s["geometry"]) / len(s["geometry"])
                    elif u_n and v_n and "lat" in u_n and "lat" in v_n:
                        c_lat = (float(u_n["lat"]) + float(v_n["lat"])) / 2.0
                        c_lon = (float(u_n["lon"]) + float(v_n["lon"])) / 2.0
                    else:
                        c_lat, c_lon = d_lat, d_lon
                    angle = math.atan2(c_lat - d_lat, c_lon - d_lon)
                    collectible.append((angle, s))

                if num_days <= 1:
                    for _, s in collectible:
                        s["day"] = 1
                else:
                    collectible.sort(key=lambda x: x[0])
                    tot_dem = sum(float(s.get("demand_kg", 0)) for _, s in collectible)
                    target_per_day = max(100.0, tot_dem / num_days)
                    curr_day = 1
                    curr_day_dem = 0.0
                    for _, s in collectible:
                        s["day"] = curr_day
                        curr_day_dem += float(s.get("demand_kg", 0))
                        if curr_day < num_days and curr_day_dem >= target_per_day * 0.95:
                            curr_day += 1
                            curr_day_dem = 0.0

                save_config(cfg)
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(json.dumps({"success": True, "config": cfg, "days": num_days}).encode("utf-8"))
            except Exception as e:
                import traceback
                traceback.print_exc()
                self.send_response(500)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(json.dumps({"success": False, "error": str(e)}).encode("utf-8"))
            return

        elif path == "/api/solve":
            try:
                if body.strip() and body != "{}":
                    try:
                        new_cfg = json.loads(body)
                        if isinstance(new_cfg, dict) and new_cfg.get("streets"):
                            save_config(new_cfg)
                    except Exception as parse_err:
                        print(f"[SERVER] Parse json in /api/solve: {parse_err}")

                cfg = load_config()
                if not cfg.get("streets"):
                    cfg = DEFAULT_CONFIG.copy()
                    save_config(cfg)

                result = solve_carp_from_config(cfg, solver_msg=False)

                # Generazione sempre attiva della mappa GIS interattiva aggiornata
                G = build_graph_from_config(cfg)
                genera_mappa_percorso(
                    G,
                    result,
                    output_file=OUTPUT_MAP_PATH,
                    depot_node=cfg.get("depot_node", 0),
                    depot_info=cfg.get("depot_info")
                )

                clean_vehicles = {}
                for k, v in result.get("vehicles", {}).items():
                    clean_vehicles[k] = {
                        "used": v.get("used", False),
                        "capacity": v.get("capacity", 0),
                        "fixed_cost": v.get("fixed_cost", 0.0),
                        "total_collected": v.get("total_collected", 0.0),
                        "movements": v.get("movements", []),
                        "shift_duration_min": v.get("shift_duration_min", 0.0),
                        "shift_max_min": v.get("shift_max_min", 300.0),
                        "slack_min": v.get("slack_min", 300.0),
                        "cpm_status": v.get("cpm_status", "RIPOSO"),
                        "volume_m3": v.get("volume_m3", 0.0),
                        "volume_capacity_m3": v.get("volume_capacity_m3", 18.0),
                        "volume_saturation_pct": v.get("volume_saturation_pct", 0.0),
                        "binding_constraint": v.get("binding_constraint", "PESO (kg)"),
                        "service_cost_total": v.get("service_cost_total", 0.0),
                        "deadhead_cost_total": v.get("deadhead_cost_total", 0.0),
                        "distance_km": v.get("distance_km", 0.0),
                        "workload_qt_per_km": v.get("workload_qt_per_km", 0.0),
                        "workload_qt_per_km_person": v.get("workload_qt_per_km_person", 0.0),
                        "crew_size": v.get("crew_size", 1),
                        "driver_rate": v.get("driver_rate", 22.0),
                        "vehicle_daily": v.get("vehicle_daily", 40.0),
                        "cost_per_km": v.get("cost_per_km", 1.20),
                        "load_qt": v.get("load_qt", round(v.get("total_collected", 0.0) / 100.0, 2)),
                        "capacity_qt": v.get("capacity_qt", round(v.get("capacity", 4500.0) / 100.0, 1)),
                        "is_compliant_5h": v.get("is_compliant_5h", True),
                    }

                streets = cfg.get("streets", [])
                total_dem_kg = sum(float(s.get("demand_kg", 0.0)) for s in streets)
                resp_data = {
                    "status": result.get("status", "OPTIMAL"),
                    "is_optimal": result.get("is_optimal", True),
                    "objective_value": result.get("objective_value", 0.0),
                    "vehicles": clean_vehicles,
                    "ro_analytics": result.get("ro_analytics", {}),
                    "total_demand_kg": total_dem_kg,
                    "total_demand_qt": round(total_dem_kg / 100.0, 2),
                    "map_url": f"/output/percorso_raccolta.html?t={int(time.time())}"
                }

                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(json.dumps(resp_data).encode("utf-8"))

            except Exception as e:
                import traceback
                traceback.print_exc()
                print(f"[SERVER] ERRORE in /api/solve: {e}", flush=True)
                self.send_response(500)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(json.dumps({"success": False, "error": str(e), "traceback": traceback.format_exc()}).encode("utf-8"))
            return

        # --------------------- CVRP ENDPOINTS ---------------------
        elif path == "/api/cvrp/solve":
            try:
                data = json.loads(body) if body.strip() and body != "{}" else load_cvrp_config()
                save_cvrp_config(data)
                res = cvrp_model.solve_cvrp(
                    depot=data["depot"],
                    customers=data["customers"],
                    vehicles=data["vehicles"],
                    cost_per_km=float(data.get("cost_per_km", 1.20))
                )
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(json.dumps(res).encode("utf-8"))
            except Exception as e:
                self.send_response(500)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(json.dumps({"success": False, "error": str(e)}).encode("utf-8"))
            return

        elif path == "/api/cvrp/reset":
            def_cfg = cvrp_model.get_default_cvrp_scenario()
            save_cvrp_config(def_cfg)
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            self.wfile.write(json.dumps({"success": True, "config": def_cfg}).encode("utf-8"))
            return

        # --------------------- VRPTW ENDPOINTS ---------------------
        elif path == "/api/vrptw/solve":
            try:
                data = json.loads(body) if body.strip() and body != "{}" else load_vrptw_config()
                save_vrptw_config(data)
                res = vrptw_model.solve_vrptw(
                    depot=data["depot"],
                    customers=data["customers"],
                    vehicles=data["vehicles"],
                    speed_kmh=float(data.get("speed_kmh", 35.0)),
                    cost_per_km=float(data.get("cost_per_km", 1.20))
                )
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(json.dumps(res).encode("utf-8"))
            except Exception as e:
                self.send_response(500)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(json.dumps({"success": False, "error": str(e)}).encode("utf-8"))
            return

        elif path == "/api/vrptw/reset":
            def_cfg = vrptw_model.get_default_vrptw_scenario()
            save_vrptw_config(def_cfg)
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            self.wfile.write(json.dumps({"success": True, "config": def_cfg}).encode("utf-8"))
            return

        # --------------------- EV-VRP / WCVRPTW-IF ENDPOINTS ---------------------
        elif path == "/api/ev_vrp/solve":
            try:
                data = json.loads(body) if body.strip() and body != "{}" else load_ev_vrp_config()
                save_ev_vrp_config(data)
                res = ev_vrp_model.solve_ev_vrp(
                    depot=data["depot"],
                    facilities=data.get("intermediate_facilities", []),
                    customers=data["customers"],
                    vehicles=data["vehicles"],
                    kwh_cost=float(data.get("kwh_cost", 0.38)),
                    kwh_per_km=float(data.get("kwh_per_km", 0.45))
                )
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(json.dumps(res).encode("utf-8"))
            except Exception as e:
                self.send_response(500)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(json.dumps({"success": False, "error": str(e)}).encode("utf-8"))
            return

        elif path == "/api/cvrp/config":
            try:
                data = json.loads(body)
                save_cvrp_config(data)
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(json.dumps({"success": True}).encode("utf-8"))
            except Exception as e:
                self.send_response(500)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(json.dumps({"success": False, "error": str(e)}).encode("utf-8"))
            return

        elif path == "/api/vrptw/config":
            try:
                data = json.loads(body)
                save_vrptw_config(data)
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(json.dumps({"success": True}).encode("utf-8"))
            except Exception as e:
                self.send_response(500)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(json.dumps({"success": False, "error": str(e)}).encode("utf-8"))
            return

        elif path == "/api/ev_vrp/config":
            try:
                data = json.loads(body)
                save_ev_vrp_config(data)
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(json.dumps({"success": True}).encode("utf-8"))
            except Exception as e:
                self.send_response(500)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(json.dumps({"success": False, "error": str(e)}).encode("utf-8"))
            return

        # --------------------- VRPPD ENDPOINTS ---------------------
        elif path == "/api/vrppd/solve":
            try:
                data = json.loads(body) if body.strip() and body != "{}" else load_vrppd_config()
                save_vrppd_config(data)
                res = vrppd_model.solve_vrppd(
                    depot=data["depot"],
                    requests=data["requests"],
                    vehicles=data["vehicles"],
                    cost_per_km=float(data.get("cost_per_km", 1.25))
                )
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(json.dumps(res).encode("utf-8"))
            except Exception as e:
                self.send_response(500)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(json.dumps({"success": False, "error": str(e)}).encode("utf-8"))
            return

        elif path == "/api/vrppd/config":
            try:
                data = json.loads(body)
                save_vrppd_config(data)
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(json.dumps({"success": True}).encode("utf-8"))
            except Exception as e:
                self.send_response(500)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(json.dumps({"success": False, "error": str(e)}).encode("utf-8"))
            return

        elif path == "/api/vrppd/reset":
            def_cfg = vrppd_model.get_default_vrppd_scenario()
            save_vrppd_config(def_cfg)
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            self.wfile.write(json.dumps({"success": True, "config": def_cfg}).encode("utf-8"))
            return

        # --------------------- MDVRP ENDPOINTS ---------------------
        elif path == "/api/mdvrp/solve":
            try:
                data = json.loads(body) if body.strip() and body != "{}" else load_mdvrp_config()
                save_mdvrp_config(data)
                res = mdvrp_model.solve_mdvrp(
                    depots=data["depots"],
                    customers=data["customers"],
                    vehicles=data["vehicles"],
                    cost_per_km=float(data.get("cost_per_km", 1.20))
                )
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(json.dumps(res).encode("utf-8"))
            except Exception as e:
                self.send_response(500)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(json.dumps({"success": False, "error": str(e)}).encode("utf-8"))
            return

        elif path == "/api/mdvrp/config":
            try:
                data = json.loads(body)
                save_mdvrp_config(data)
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(json.dumps({"success": True}).encode("utf-8"))
            except Exception as e:
                self.send_response(500)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(json.dumps({"success": False, "error": str(e)}).encode("utf-8"))
            return

        elif path == "/api/mdvrp/reset":
            def_cfg = mdvrp_model.get_default_mdvrp_scenario()
            save_mdvrp_config(def_cfg)
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            self.wfile.write(json.dumps({"success": True, "config": def_cfg}).encode("utf-8"))
            return

        # --------------------- PCARP ENDPOINTS ---------------------
        elif path == "/api/pcarp/solve":
            try:
                req_data = json.loads(body) if body.strip() and body != "{}" else {}
                data = load_pcarp_config()
                if isinstance(req_data.get("config"), dict) and "streets" in req_data["config"]:
                    data = req_data["config"]
                    save_pcarp_config(data)
                elif "streets" in req_data:
                    data = req_data
                    save_pcarp_config(data)

                selected_day = req_data.get("selected_day", "ALL")
                auto_balance = bool(req_data.get("auto_balance_calendar", False))
                respect_locks = bool(req_data.get("respect_manual_locks", True))

                res = pcarp_model.solve_pcarp(
                    depot=data.get("depot") or {"id": 0, "lat": 45.6652, "lon": 12.2385},
                    streets=data.get("streets", []),
                    vehicles=data.get("vehicles", []),
                    selected_day=selected_day,
                    nodes=data.get("nodes"),
                    depot_node=int(data.get("depot_node", 0)),
                    depot_info=data.get("depot_info"),
                    fractions_schedule=data.get("fractions_schedule"),
                    auto_balance_calendar=auto_balance,
                    respect_manual_locks=respect_locks,
                )
                if auto_balance:
                    save_pcarp_config(data)
                    res["updated_config"] = data

                self.send_response(200)
                self.send_header("Content-Type", "application/json; charset=utf-8")
                self.end_headers()
                self.wfile.write(json.dumps(res, ensure_ascii=False).encode("utf-8"))
            except Exception as e:
                import traceback
                traceback.print_exc()
                self.send_response(500)
                self.send_header("Content-Type", "application/json; charset=utf-8")
                self.end_headers()
                self.wfile.write(json.dumps({"success": False, "error": str(e)}).encode("utf-8"))
            return

        elif path == "/api/pcarp/import_osm":
            try:
                from import_map import import_osm_by_place, import_osm_by_point
                req = json.loads(body) if body else {}
                place = req.get("place")
                lat = req.get("lat")
                lon = req.get("lon")
                dist = int(req.get("dist", 600))
                max_streets = int(req.get("max_streets", 0))
                demand_per_meter = float(req.get("demand_per_meter", 1.2))
                depot_query = req.get("depot_query") or req.get("depot")
                depot_lat = req.get("depot_lat")
                depot_lon = req.get("depot_lon")

                if place:
                    d_lat = float(depot_lat) if depot_lat is not None and str(depot_lat).strip() != "" else None
                    d_lon = float(depot_lon) if depot_lon is not None and str(depot_lon).strip() != "" else None
                    raw_carp_cfg = import_osm_by_place(
                        place,
                        depot_lat=d_lat,
                        depot_lon=d_lon,
                        depot_query=depot_query,
                        demand_per_meter=demand_per_meter,
                        max_streets=max_streets,
                    )
                elif lat is not None and lon is not None:
                    raw_carp_cfg = import_osm_by_point(
                        float(lat),
                        float(lon),
                        dist_meters=dist,
                        demand_per_meter=demand_per_meter,
                    )
                    raw_carp_cfg["place_name"] = f"Area GPS ({float(lat):.4f}, {float(lon):.4f})"
                else:
                    raise ValueError("Specificare il nome di un Comune/Quartiere o coordinate GPS.")

                pcarp_cfg = pcarp_model.convert_carp_osm_to_pcarp_config(
                    raw_carp_cfg,
                    existing_vehicles=None,
                    auto_optimize_days=True,
                )
                save_pcarp_config(pcarp_cfg)
                self.send_response(200)
                self.send_header("Content-Type", "application/json; charset=utf-8")
                self.end_headers()
                self.wfile.write(json.dumps({"success": True, "config": pcarp_cfg}, ensure_ascii=False).encode("utf-8"))
            except Exception as e:
                import traceback
                traceback.print_exc()
                self.send_response(500)
                self.send_header("Content-Type", "application/json; charset=utf-8")
                self.end_headers()
                self.wfile.write(json.dumps({"success": False, "error": str(e), "traceback": traceback.format_exc()}).encode("utf-8"))
            return

        elif path == "/api/pcarp/sync_from_carp":
            try:
                carp_cfg = load_config()
                pcarp_cfg = pcarp_model.convert_carp_osm_to_pcarp_config(
                    carp_cfg,
                    existing_vehicles=None,
                    auto_optimize_days=True,
                )
                save_pcarp_config(pcarp_cfg)
                self.send_response(200)
                self.send_header("Content-Type", "application/json; charset=utf-8")
                self.end_headers()
                self.wfile.write(json.dumps({"success": True, "config": pcarp_cfg}, ensure_ascii=False).encode("utf-8"))
            except Exception as e:
                import traceback
                traceback.print_exc()
                self.send_response(500)
                self.send_header("Content-Type", "application/json; charset=utf-8")
                self.end_headers()
                self.wfile.write(json.dumps({"success": False, "error": str(e)}).encode("utf-8"))
            return

        elif path == "/api/pcarp/auto_profile":
            try:
                req_data = json.loads(body) if body and body.strip() else {}
                data = req_data.get("config") if isinstance(req_data.get("config"), dict) else load_pcarp_config()
                reset_manual = bool(req_data.get("reset_manual", True))
                summary = pcarp_model.apply_user_profiles_to_streets(
                    streets=data.get("streets", []),
                    vehicles=data.get("vehicles", []),
                    depot=data.get("depot"),
                    fractions_schedule=data.get("fractions_schedule"),
                    reset_manual=reset_manual,
                )
                save_pcarp_config(data)
                self.send_response(200)
                self.send_header("Content-Type", "application/json; charset=utf-8")
                self.end_headers()
                self.wfile.write(json.dumps({"success": True, "config": data, "summary": summary}, ensure_ascii=False).encode("utf-8"))
            except Exception as e:
                self.send_response(500)
                self.send_header("Content-Type", "application/json; charset=utf-8")
                self.end_headers()
                self.wfile.write(json.dumps({"success": False, "error": str(e)}).encode("utf-8"))
            return

        elif path == "/api/pcarp/config":
            try:
                data = json.loads(body)
                save_pcarp_config(data)
                self.send_response(200)
                self.send_header("Content-Type", "application/json; charset=utf-8")
                self.end_headers()
                self.wfile.write(json.dumps({"success": True}).encode("utf-8"))
            except Exception as e:
                self.send_response(500)
                self.send_header("Content-Type", "application/json; charset=utf-8")
                self.end_headers()
                self.wfile.write(json.dumps({"success": False, "error": str(e)}).encode("utf-8"))
            return

        elif path == "/api/pcarp/reset":
            def_cfg = pcarp_model.get_default_pcarp_scenario()
            save_pcarp_config(def_cfg)
            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.end_headers()
            self.wfile.write(json.dumps({"success": True, "config": def_cfg}, ensure_ascii=False).encode("utf-8"))
            return

        # --------------------- CARPTW ENDPOINTS ---------------------
        elif path == "/api/carptw/solve":
            try:
                req_data = json.loads(body) if body.strip() and body != "{}" else {}
                data = load_carptw_config()
                if "streets" in req_data:
                    data = req_data
                    save_carptw_config(data)
                speed = float(req_data.get("speed_kmh", data.get("urban_speed_kmh", 25.0)))
                res = carptw_model.solve_carptw(
                    depot=data["depot"],
                    streets=data["streets"],
                    vehicles=data["vehicles"],
                    speed_kmh=speed
                )
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(json.dumps(res).encode("utf-8"))
            except Exception as e:
                self.send_response(500)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(json.dumps({"success": False, "error": str(e)}).encode("utf-8"))
            return

        elif path == "/api/carptw/config":
            try:
                data = json.loads(body)
                save_carptw_config(data)
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(json.dumps({"success": True}).encode("utf-8"))
            except Exception as e:
                self.send_response(500)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(json.dumps({"success": False, "error": str(e)}).encode("utf-8"))
            return

        elif path == "/api/carptw/reset":
            def_cfg = carptw_model.get_default_carptw_scenario()
            save_carptw_config(def_cfg)
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            self.wfile.write(json.dumps({"success": True, "config": def_cfg}).encode("utf-8"))
            return

        # --------------------- CARPIF ENDPOINTS ---------------------
        elif path == "/api/carpif/solve":
            try:
                req_data = json.loads(body) if body.strip() and body != "{}" else {}
                data = load_carpif_config()
                if "streets" in req_data:
                    data = req_data
                    save_carpif_config(data)
                res = carpif_model.solve_carpif(
                    depot=data["depot"],
                    intermediate_facilities=data.get("intermediate_facilities", []),
                    streets=data["streets"],
                    vehicles=data["vehicles"]
                )
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(json.dumps(res).encode("utf-8"))
            except Exception as e:
                self.send_response(500)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(json.dumps({"success": False, "error": str(e)}).encode("utf-8"))
            return

        elif path == "/api/carpif/config":
            try:
                data = json.loads(body)
                save_carpif_config(data)
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(json.dumps({"success": True}).encode("utf-8"))
            except Exception as e:
                self.send_response(500)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(json.dumps({"success": False, "error": str(e)}).encode("utf-8"))
            return

        elif path == "/api/carpif/reset":
            def_cfg = carpif_model.get_default_carpif_scenario()
            save_carpif_config(def_cfg)
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            self.wfile.write(json.dumps({"success": True, "config": def_cfg}).encode("utf-8"))
            return

        # --------------------- DCARP ENDPOINTS ---------------------
        elif path == "/api/dcarp/solve":
            try:
                req_data = json.loads(body) if body.strip() and body != "{}" else {}
                data = load_dcarp_config()
                if "streets" in req_data and "vehicles" in req_data:
                    data = req_data
                    save_dcarp_config(data)
                trigger_event = req_data.get("trigger_event")
                if not trigger_event:
                    # Default trigger event (primo evento disponibile)
                    avail = data.get("available_events", [])
                    trigger_event = avail[0] if avail else {"type": "URGENT_DEMAND", "data": {}}
                res = dcarp_model.solve_dcarp(
                    scenario=data,
                    trigger_event=trigger_event
                )
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(json.dumps(res).encode("utf-8"))
            except Exception as e:
                self.send_response(500)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(json.dumps({"success": False, "error": str(e)}).encode("utf-8"))
            return

        elif path == "/api/dcarp/config":
            try:
                data = json.loads(body)
                save_dcarp_config(data)
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(json.dumps({"success": True}).encode("utf-8"))
            except Exception as e:
                self.send_response(500)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(json.dumps({"success": False, "error": str(e)}).encode("utf-8"))
            return

        elif path == "/api/dcarp/reset":
            def_cfg = dcarp_model.get_default_dcarp_scenario()
            save_dcarp_config(def_cfg)
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            self.wfile.write(json.dumps({"success": True, "config": def_cfg}).encode("utf-8"))
            return

        self.send_response(404)
        self.end_headers()

    def do_PUT(self):
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path
        length = int(self.headers.get("Content-Length", 0))
        raw_body = self.rfile.read(length) if length > 0 else b""
        body = raw_body.decode("utf-8") if raw_body else "{}"

        if path.startswith("/api/scenarios/"):
            user = self.get_auth_user()
            if not user:
                self.send_json(401, {"success": False, "error": "Accedi per aggiornare le configurazioni."})
                return
            parts = path.strip("/").split("/")
            if len(parts) == 3 and parts[2].isdigit():
                scen_id = int(parts[2])
                try:
                    data = json.loads(body)
                    ok = auth_db.update_scenario(
                        scen_id,
                        user["id"],
                        name=data.get("name"),
                        description=data.get("description"),
                        config=data.get("config")
                    )
                    if ok:
                        self.send_json(200, {"success": True, "message": "Configurazione aggiornata con successo!"})
                    else:
                        self.send_json(404, {"success": False, "error": "Configurazione non trovata o non autorizzata."})
                except Exception as e:
                    self.send_json(500, {"success": False, "error": str(e)})
                return
        self.send_json(404, {"error": "Not found"})

    def do_DELETE(self):
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path

        if path.startswith("/api/scenarios/"):
            user = self.get_auth_user()
            if not user:
                self.send_json(401, {"success": False, "error": "Accedi per eliminare le configurazioni."})
                return
            parts = path.strip("/").split("/")
            if len(parts) == 3 and parts[2].isdigit():
                scen_id = int(parts[2])
                ok = auth_db.delete_scenario(scen_id, user["id"])
                if ok:
                    self.send_json(200, {"success": True, "message": "Configurazione eliminata con successo!"})
                else:
                    self.send_json(404, {"success": False, "error": "Configurazione non trovata o non autorizzata."})
                return
        self.send_json(404, {"error": "Not found"})


def find_free_port(start_port=8085, max_attempts=10):
    import socket
    for p in range(start_port, start_port + max_attempts):
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            try:
                s.bind(("", p))
                return p
            except OSError:
                continue
    return start_port


class ThreadedTCPServer(socketserver.ThreadingMixIn, socketserver.TCPServer):
    allow_reuse_address = True
    daemon_threads = True


def run_server(port: int = None):
    os.makedirs(WEB_DIR, exist_ok=True)
    os.makedirs(os.path.join(BASE_DIR, "output"), exist_ok=True)
    os.makedirs(os.path.join(BASE_DIR, "data"), exist_ok=True)

    if port is None:
        port = int(os.environ.get("PORT", find_free_port(8085)))

    with ThreadedTCPServer(("", port), CARPRequestHandler) as httpd:
        print(f"\n==================================================================")
        print(f" PIATTAFORMA OR-ROUTE RICERCA OPERATIVA ATTIVA: http://localhost:{port}")
        print(f"==================================================================\n")
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\nChiusura server...")
            httpd.server_close()


if __name__ == "__main__":
    run_server()
