#!/usr/bin/env python3
"""Build the local/private 2027.1 pack on top of the game's canonical regional structure."""
from __future__ import annotations

import copy
import csv
import hashlib
import json
import math
import re
import subprocess
import unicodedata
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE_DIR = Path(r"D:\Prancheta\Elencos")
OUTPUT = ROOT / "src" / "data" / "packs" / "privateRealWorld2027_1.json"
CUTOFF_YEAR = 2026
SEASON = 2027
PACK_ID = "private-real-world-2027-brazil-europe-south-america"
PACK_NAME = "Base Real Privada · Mundo Completo (2027.1)"

POSITION_MAP = {
    "GOL": "GK", "ZAG": "CB", "LD": "RB", "LE": "LB", "VOL": "DM",
    "MC": "CM", "MEI": "AM", "PE": "LW", "PD": "RW", "CA": "ST",
    # Generic source labels are approximated to the closest supported role.
    "DEF": "CB", "ATA": "ST", "PTA": "LW", "FB": "RB",
}
POSITION_TARGET = [
    "GK", "GK", "CB", "CB", "CB", "CB", "LB", "LB", "RB", "RB",
    "DM", "DM", "CM", "CM", "CM", "AM", "AM", "LW", "LW", "RW", "RW", "ST", "ST",
]
BRAZIL_SOURCE_TO_CANONICAL = {
    "Flamengo": "CR Flamengo",
    "Palmeiras": "SE Palmeiras",
    "Botafogo": "Botafogo FR",
    "Atlético-MG": "Clube Atlético Mineiro",
    "São Paulo": "São Paulo FC",
    "Internacional": "SC Internacional",
    "Corinthians": "SC Corinthians Paulista",
    "Cruzeiro": "Cruzeiro EC",
    "Fluminense": "Fluminense FC",
    "Grêmio": "Grêmio FBPA",
    "Bahia": "EC Bahia",
    "Fortaleza": "Fortaleza EC",
    "Santos": "Santos FC",
    "Vasco": "CR Vasco da Gama",
    "Red Bull Bragantino": "Red Bull Bragantino",
    "Vitória": "EC Vitória",
    "Juventude": "EC Juventude",
    "Sport": "Sport Club do Recife",
    "Ceará": "Ceará SC",
    "Mirassol": "Mirassol FC",
    "Athletico-PR": "Club Athletico Paranaense",
    "Coritiba": "Coritiba FBC",
    "Goiás": "Goiás EC",
    "Atlético-GO": "Atlético Clube Goianiense",
    "Criciúma": "Criciúma EC",
    "América-MG": "América Futebol Clube",
    "Cuiabá": "Cuiabá EC",
    "Avaí": "Avaí FC",
    "Paysandu": "Paysandu SC",
    "Remo": "Clube do Remo",
    "Vila Nova": "Vila Nova FC",
    "Chapecoense": "Associação Chapecoense",
    "Náutico": "Clube Náutico Capibaribe",
    "Ponte Preta": "AA Ponte Preta",
    "Guarani": "Guarani FC",
    "ABC": "ABC FC",
    "CSA": "Centro Sportivo Alagoano",
    "Botafogo-PB": "Botafogo FC-PB",
    "Londrina": "Londrina EC",
    "São Bernardo": "São Bernardo FC",
    "Confiança": "AD Confiança",
    "Ypiranga-RS": "Ypiranga FC",
    "Tombense": "Tombense FC",
    "Santa Cruz": "Santa Cruz FC",
    "América-RN": "América FC-RN",
    "Portuguesa": "Associação Portuguesa de Desportos",
    "Brasil de Pelotas": "GE Brasil de Pelotas",
    "Treze": "Treze FC",
    "Manaus": "Manaus FC",
    "Brasiliense": "Brasiliense FC",
    "Inter de Limeira": "AA Internacional de Limeira",
    "Sergipe": "CS Sergipe",
}
SOUTH_AMERICA_SOURCE_TO_CANONICAL = {
    "River Plate": "CA River Plate",
    "Boca Juniors": "CA Boca Juniors",
    "Racing Club": "Racing Club",
    "Independiente": "CA Independiente",
    "San Lorenzo": "CA San Lorenzo de Almagro",
    "Estudiantes": "Estudiantes de La Plata",
    "Peñarol": "CA Peñarol",
    "Nacional": "Club Nacional de Football",
    "Colo Colo": "CSD Colo-Colo",
    "Atlético Nacional": "Atlético Nacional",
    "LDU Quito": "LDU Quito",
    "Olimpia": "Club Olimpia",
}
EUROPE_SOURCE_LEAGUES = {
    "Premier League": "real-eng-premier-2026",
    "La Liga": "real-esp-laliga-2026",
    "Serie A": "real-ita-seriea-2026",
    "Bundesliga": "real-ger-bundesliga-2026",
    "Ligue 1": "real-fra-ligue1-2026",
}
SOUTH_AMERICA_SOURCE_LEAGUES = {
    "Liga Profesional Argentina 2027": "real-arg-primera-2026",
    "Liga Sul-Americana (os seis clubes do jogo)": "real-conmebol-superliga-2026",
}
BRAZIL_SOURCE_SERIES = {
    "A": "real-br-serie-a-2026",
    "B": "real-br-serie-b-2026",
    "C": "real-br-serie-c-2026",
    "D": "real-br-serie-d-2026",
}
COMPETITION_STRENGTH = {
    "real-br-serie-a-2026": 75,
    "real-br-serie-b-2026": 70,
    "real-br-serie-c-2026": 62,
    "real-br-serie-d-2026": 55,
    "real-arg-primera-2026": 72,
    "real-conmebol-superliga-2026": 73,
    "real-eng-premier-2026": 80,
    "real-esp-laliga-2026": 80,
    "real-ita-seriea-2026": 79,
    "real-ger-bundesliga-2026": 79,
    "real-fra-ligue1-2026": 77,
}


def slug(value: str) -> str:
    ascii_value = unicodedata.normalize("NFKD", value).encode("ascii", "ignore").decode("ascii")
    return re.sub(r"-+", "-", re.sub(r"[^a-z0-9]+", "-", ascii_value.lower())).strip("-") or "clube"


def normalize_name(value: str) -> str:
    ascii_value = unicodedata.normalize("NFKD", value).encode("ascii", "ignore").decode("ascii")
    return re.sub(r"[^a-z0-9]+", "", ascii_value.lower())


def read_csv(path: Path) -> list[dict[str, str]]:
    with path.open("r", encoding="utf-8-sig", newline="") as handle:
        return list(csv.DictReader(handle))


def clamp(value: int, low: int, high: int) -> int:
    return max(low, min(high, value))


def rounded(value: float) -> int:
    return math.floor(value + 0.5)


def game_rating(age: int, position: str, strength: int) -> int:
    # Gameplay estimate only: the source files do not provide game ratings.
    age_adj = -1 if age <= 20 else (1 if 23 <= age <= 29 else (-1 if age >= 32 else 0))
    position_adj = 1 if ((position in ("GK", "CB") and 27 <= age <= 34)
                         or (position in ("LW", "RW") and age <= 25)) else 0
    context_adj = clamp(rounded((strength - 78) * 0.12), -2, 2)
    return clamp(70 + age_adj + position_adj + context_adj, 45, 96)


def update_season_id(value: str) -> str:
    return value.replace("2026", "2027")


def load_canonical_world() -> dict:
    code = (
        "import { buildPrivateRealBlueprintPack } from './src/data/packs/privateRealCatalog.ts'; "
        "console.log(JSON.stringify(buildPrivateRealBlueprintPack('mundo', 2026)));"
    )
    command = f'npx.cmd tsx -e "{code}"'
    completed = subprocess.run(
        command,
        cwd=ROOT,
        shell=True,
        check=True,
        capture_output=True,
        text=True,
        encoding="utf-8",
    )
    return json.loads(completed.stdout)


def source_competition_and_club(
    row: dict[str, str],
    source: str,
    clubs_by_source_name: dict[tuple[str, str, str], dict],
) -> tuple[str | None, dict | None, str | None]:
    source_name = (row.get("clube") or "").strip()
    if not source_name:
        return None, None, None

    if source == "Brasil":
        canonical_name = BRAZIL_SOURCE_TO_CANONICAL.get(source_name, source_name)
        competition_id = BRAZIL_SOURCE_SERIES.get((row.get("serie") or "").strip().upper())
        name_scope = "*"
    elif source == "Europa":
        source_league = (row.get("liga") or "").strip()
        competition_id = EUROPE_SOURCE_LEAGUES.get(source_league)
        if not competition_id:
            return None, None, source_name
        canonical_name = source_name
        name_scope = competition_id
    else:
        source_league = (row.get("liga") or "").strip()
        competition_id = SOUTH_AMERICA_SOURCE_LEAGUES.get(source_league)
        if not competition_id:
            return None, None, source_name
        canonical_name = SOUTH_AMERICA_SOURCE_TO_CANONICAL.get(source_name, source_name)
        name_scope = competition_id

    if not competition_id:
        return None, None, source_name
    club = clubs_by_source_name.get((source, name_scope, normalize_name(canonical_name)))
    return competition_id, club, None if club else source_name


def make_source_club(source_name: str, competition_id: str, source: str) -> dict:
    """Create deterministic, explicitly generic metadata for source clubs absent from 2026."""
    suffix = competition_id.replace("real-", "").replace("-2026", "")
    club_id = f"real-source-2027-{suffix}-{slug(source_name)}"
    digest = hashlib.sha256(f"{competition_id}:{source_name}".encode("utf-8")).digest()
    reputation = clamp(COMPETITION_STRENGTH.get(competition_id, 68) + (digest[0] % 9) - 4, 48, 90)
    palette = [
        ("#174B35", "#F4F1E8", "#D9A436"), ("#173A63", "#F4F1E8", "#C0392B"),
        ("#A51E2A", "#F4F1E8", "#202020"), ("#E2B52B", "#202020", "#F4F1E8"),
        ("#46245E", "#F4F1E8", "#D9A436"), ("#137A88", "#F4F1E8", "#202020"),
        ("#E56728", "#202020", "#F4F1E8"), ("#394B59", "#F4F1E8", "#C0392B"),
    ]
    colors = palette[digest[1] % len(palette)]
    if source == "Brasil":
        country, continent = "Brasil", "América do Sul"
        tier = next(key for key, value in BRAZIL_SOURCE_SERIES.items() if value == competition_id)
        budget_base = {"A": 28_000_000, "B": 12_000_000, "C": 5_000_000, "D": 2_000_000}[tier]
    elif source == "Europa":
        country = {
            "real-eng-premier-2026": "Inglaterra",
            "real-esp-laliga-2026": "Espanha",
            "real-ita-seriea-2026": "Itália",
            "real-ger-bundesliga-2026": "Alemanha",
            "real-fra-ligue1-2026": "França",
        }[competition_id]
        continent, budget_base = "Europa", 35_000_000
    else:
        country = "Argentina" if competition_id == "real-arg-primera-2026" else {
            "Peñarol": "Uruguai", "Nacional": "Uruguai", "Colo Colo": "Chile",
            "Atlético Nacional": "Colômbia", "LDU Quito": "Equador", "Olimpia": "Paraguai",
        }.get(source_name, "América do Sul")
        continent, budget_base = "América do Sul", 18_000_000
    words = re.findall(r"[A-Za-zÀ-ÿ0-9]+", source_name)
    short_name = "".join(word[0] for word in words[:4]).upper() if len(words) > 1 else "".join(words)[:3].upper()
    return {
        "id": club_id,
        "name": source_name,
        "shortName": short_name or slug(source_name)[:3].upper(),
        "city": "Não informado",
        "state": "—",
        "country": country,
        "continent": continent,
        "stadium": "Não informado",
        "stadiumCapacity": 20000,
        "colors": {"primary": colors[0], "secondary": colors[1], "accent": colors[2]},
        "badgePattern": "vertical",
        "badgeShape": "cut_corner",
        "tier": "grande" if reputation >= 82 else ("medio" if reputation >= 70 else "pequeno"),
        "reputation": reputation,
        "fanBase": 42 + digest[3] % 39,
        "budget": budget_base * (85 + digest[2] % 31) // 100,
        "competitionId": competition_id,
        "leagueId": competition_id,
        "boardProject": "Competir com responsabilidade financeira",
        "pressForecast": "Objetivo de temporada a definir",
        "difficultyLabel": "Médio",
        "youthStrength": 68 + digest[4] % 19,
        "titlesCount": 0,
    }


def update_club_roster(
    club: dict,
    rows: list[tuple[dict[str, str], str]],
    source_region: str,
    skipped_unknown_position: Counter,
    default_age_count: Counter,
    default_nationality_count: Counter,
    coarse_position_count: Counter,
) -> list[dict]:
    players: list[dict] = []
    seen_player_keys: Counter = Counter()
    strength = COMPETITION_STRENGTH.get(club["competitionId"], 70)

    for row, row_source in rows:
        raw_pos = (row.get("posicao") or "").strip().upper().replace("*", "")
        position = POSITION_MAP.get(raw_pos)
        if not position:
            skipped_unknown_position[row_source] += 1
            continue
        if raw_pos in ("DEF", "ATA", "PTA", "FB"):
            coarse_position_count[raw_pos] += 1

        age_raw = (row.get("idade") if row_source == "Europa" else row.get("nascimento")) or ""
        age_raw = age_raw.strip()
        if row_source == "Europa" and age_raw.isdigit():
            age = int(age_raw)
        elif row_source in ("América do Sul", "Brasil") and age_raw.isdigit() and 1900 <= int(age_raw) <= CUTOFF_YEAR:
            age = CUTOFF_YEAR - int(age_raw)
        else:
            age = 24
            default_age_count[row_source] += 1
        if age < 15 or age > 50:
            age = 24
            default_age_count[row_source] += 1

        nationality = (row.get("nacionalidade") or "").strip() or "Desconhecida"
        if nationality == "Desconhecida":
            default_nationality_count[row_source] += 1

        name = (row.get("jogador") or "").strip()
        if not name:
            continue
        player_key = (club["id"], name.casefold())
        occurrence = seen_player_keys[player_key]
        seen_player_keys[player_key] += 1
        suffix = f"-{occurrence + 1}" if occurrence else ""
        player_id = f"2027-pl-{slug(club['id'])}-{slug(name)}{suffix}"
        overall = game_rating(age, position, strength)
        potential_bump = 8 if age <= 20 else (6 if age <= 23 else (4 if age <= 26 else 2))
        players.append({
            "id": player_id,
            "name": name,
            "age": age,
            "nationality": nationality,
            "position": position,
            "overall": overall,
            "potential": min(92, overall + potential_bump),
            "clubId": club["id"],
            "status": "active",
            "shirtNumber": len(players) + 1,
        })

    positions = Counter(player["position"] for player in players)
    next_number = 1
    while positions["GK"] < 2:
        name = f"[FICTÍCIO] Reserva GK {next_number:02d}"
        players.append({
            "id": f"2027-pl-{slug(club['id'])}-ficticio-{next_number:02d}",
            "name": name,
            "age": 22,
            "nationality": "Desconhecida",
            "position": "GK",
            "overall": 52,
            "potential": 58,
            "clubId": club["id"],
            "status": "active",
            "shirtNumber": len(players) + 1,
        })
        positions["GK"] += 1
        next_number += 1

    while len(players) < 23:
        deficits = [
            (target - positions[position], -idx, position)
            for idx, position in enumerate(dict.fromkeys(POSITION_TARGET))
            for target in [POSITION_TARGET.count(position)]
            if positions[position] < target
        ]
        position = max(deficits)[2] if deficits else "CM"
        name = f"[FICTÍCIO] Reserva {position} {next_number:02d}"
        players.append({
            "id": f"2027-pl-{slug(club['id'])}-ficticio-{next_number:02d}",
            "name": name,
            "age": 22,
            "nationality": "Desconhecida",
            "position": position,
            "overall": 52,
            "potential": 58,
            "clubId": club["id"],
            "status": "active",
            "shirtNumber": len(players) + 1,
        })
        positions[position] += 1
        next_number += 1

    return players


def main() -> None:
    europe_path = SOURCE_DIR / "elencos_europa_2027.csv"
    south_path = SOURCE_DIR / "elencos_sulamerica_2027.csv"
    brazil_path = next(SOURCE_DIR.glob("elenco_completo*.csv"), None)
    if not europe_path.is_file() or not south_path.is_file() or brazil_path is None:
        raise SystemExit(f"CSV de entrada não encontrado em {SOURCE_DIR}")

    base = load_canonical_world()
    canonical_clubs = copy.deepcopy(base["clubs"])
    clubs_by_source_name: dict[tuple[str, str, str], dict] = {}
    for club in canonical_clubs:
        competition_id = club["competitionId"]
        if competition_id.startswith("real-br-serie-"):
            clubs_by_source_name[("Brasil", "*", normalize_name(club["name"]))] = club
        elif competition_id in EUROPE_SOURCE_LEAGUES.values():
            clubs_by_source_name[("Europa", competition_id, normalize_name(club["name"]))] = club
        elif competition_id in SOUTH_AMERICA_SOURCE_LEAGUES.values():
            clubs_by_source_name[("América do Sul", competition_id, normalize_name(club["name"]))] = club

    source_rows: list[tuple[dict[str, str], str]] = []
    source_counts = Counter()
    for row in read_csv(europe_path):
        source_counts["Europa"] += 1
        source_rows.append((row, "Europa"))
    for row in read_csv(south_path):
        source_counts["América do Sul"] += 1
        source_rows.append((row, "América do Sul"))
    for row in read_csv(brazil_path):
        if (row.get("serie") or "").strip().upper() in BRAZIL_SOURCE_SERIES:
            source_counts["Brasil"] += 1
            source_rows.append((row, "Brasil"))

    clubs = canonical_clubs
    clubs_by_id = {club["id"]: club for club in clubs}
    new_source_clubs: dict[tuple[str, str], dict] = {}
    source_rows_by_club: dict[str, list[tuple[dict[str, str], str]]] = defaultdict(list)
    source_clubs_by_region: dict[str, set[str]] = defaultdict(set)
    unmapped_source_clubs: dict[str, set[str]] = defaultdict(set)
    new_source_clubs_by_region = Counter()
    for row, source in source_rows:
        competition_id, club, unmatched_name = source_competition_and_club(row, source, clubs_by_source_name)
        source_name = (row.get("clube") or "").strip()
        if not competition_id or not source_name:
            if unmatched_name:
                unmapped_source_clubs[source].add(unmatched_name)
            continue
        source_clubs_by_region[source].add(source_name)
        if club is None:
            key = (competition_id, normalize_name(source_name))
            club = new_source_clubs.get(key)
            if club is None:
                club = make_source_club(source_name, competition_id, source)
                if club["id"] in clubs_by_id:
                    raise ValueError(f"ID de clube duplicado ao importar {source_name}: {club['id']}")
                clubs.append(club)
                clubs_by_id[club["id"]] = club
                new_source_clubs[key] = club
                new_source_clubs_by_region[source] += 1
            clubs_by_source_name[(source, competition_id, normalize_name(source_name))] = club
        else:
            # The supplied 2027 league assignment is authoritative for new careers.
            club["competitionId"] = competition_id
            club["leagueId"] = competition_id
        source_rows_by_club[club["id"]].append((row, source))

    skipped_unknown_position = Counter()
    default_age_count = Counter()
    default_nationality_count = Counter()
    coarse_position_count = Counter()
    source_players_by_club: dict[str, list[dict]] = {}
    source_rows_used_by_region = Counter()
    synthetic_count = 0
    for club_id, rows in source_rows_by_club.items():
        club = clubs_by_id[club_id]
        source_region = rows[0][1]
        roster = update_club_roster(
            club,
            rows,
            source_region,
            skipped_unknown_position,
            default_age_count,
            default_nationality_count,
            coarse_position_count,
        )
        named_count = sum(not player["name"].startswith("[FICTÍCIO]") for player in roster)
        if named_count == 0:
            raise ValueError(f"Nenhum jogador com posição utilizável foi encontrado para {club['name']}.")
        source_players_by_club[club_id] = roster
        source_rows_used_by_region[source_region] += len(rows)
        synthetic_count += sum(player["name"].startswith("[FICTÍCIO]") for player in roster)

    updated_club_ids = set(source_players_by_club)
    players = [
        copy.deepcopy(player)
        for player in base["players"]
        if player.get("clubId") not in updated_club_ids or player.get("isYouthProspect")
    ]
    for roster in source_players_by_club.values():
        players.extend(roster)

    for club in clubs:
        club["competitionId"] = update_season_id(club["competitionId"])
        if club.get("leagueId"):
            club["leagueId"] = update_season_id(club["leagueId"])

    competitions = copy.deepcopy(base["competitions"])
    for competition in competitions:
        old_id = competition["id"]
        competition["id"] = update_season_id(old_id)
        competition["name"] = competition["name"].replace("2026", "2027")
        competition["season"] = SEASON
        competition["clubIds"] = [club["id"] for club in clubs if club["competitionId"] == competition["id"]]

    pack = {
        **base,
        "id": PACK_ID,
        "name": PACK_NAME,
        "profile": "private-real",
        "season": SEASON,
        "region": "mundo",
        "source": (
            "Elencos 2027 dos CSVs locais fornecidos pelo usuário: Brasil Séries A–D, "
            "cinco ligas europeias, Liga Argentina e seis clubes continentais. "
            "Clubes são associados à competição indicada na fonte; clubes fora do catálogo 2026 "
            "recebem IDs estáveis e metadados técnicos genéricos marcados como não informados."
        ),
        "licenseNote": (
            "Uso pessoal/local privado. Não redistribuir nem incluir em builds públicos. "
            "Ratings e potencial sem nota-fonte são estimativas locais; cidade, estádio, capacidade, "
            "cores e finanças genéricas dos clubes novos não são dados factuais."
        ),
        "version": "1.2.0",
        "clubs": clubs,
        "players": players,
        "staff": copy.deepcopy(base["staff"]),
        "competitions": competitions,
        "nationalTeams": copy.deepcopy(base.get("nationalTeams", [])),
    }

    expected_source_clubs = {"Brasil": 114, "Europa": 96, "América do Sul": 36}
    if {region: len(names) for region, names in source_clubs_by_region.items()} != expected_source_clubs:
        raise ValueError(
            "Cobertura inesperada de clubes nos CSVs: "
            f"{ {region: len(names) for region, names in source_clubs_by_region.items()} }"
        )
    if len(pack["clubs"]) != 250 or len(pack["nationalTeams"]) != 12:
        raise ValueError(
            f"Esperados 250 clubes (246 das fontes + 4 preservados sem fonte) e 12 seleções; "
            f"recebidos {len(pack['clubs'])} clubes e {len(pack['nationalTeams'])} seleções."
        )
    if len(pack["competitions"]) != 11:
        raise ValueError(f"O blueprint mundial deveria ter 11 ligas, recebeu {len(pack['competitions'])}.")
    if len(updated_club_ids) != 246:
        raise ValueError(f"Esperados 246 clubes com elenco-fonte; encontrados {len(updated_club_ids)}.")
    if any(len(competition["clubIds"]) < 2 for competition in pack["competitions"]):
        raise ValueError("Toda competição do pacote mundial precisa ter ao menos dois clubes.")

    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text(json.dumps(pack, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    updated_by_competition = Counter(
        update_season_id(clubs_by_id[club_id]["competitionId"]) for club_id in updated_club_ids
    )
    fallback_clubs = [club["name"] for club in canonical_clubs if club["id"] not in updated_club_ids]
    competition_counts = {competition["id"]: len(competition["clubIds"]) for competition in competitions}
    print(json.dumps({
        "output": str(OUTPUT),
        "id": pack["id"],
        "version": pack["version"],
        "season": pack["season"],
        "clubs": len(pack["clubs"]),
        "competitions": len(pack["competitions"]),
        "clubsByCompetition": competition_counts,
        "nationalTeams": len(pack["nationalTeams"]),
        "players": len(pack["players"]),
        "sourceRows": dict(source_counts),
        "sourcePlayersBeforePositionFilter": dict(source_rows_used_by_region),
        "sourceClubsInFullCSVs": {region: len(names) for region, names in source_clubs_by_region.items()},
        "clubsWithUpdatedRosters": len(updated_club_ids),
        "updatedClubsByCompetition": dict(updated_by_competition),
        "newlyCreatedSourceClubs": dict(new_source_clubs_by_region),
        "fallbackClubsUsing2026Roster": fallback_clubs,
        "syntheticFictionalReserves": synthetic_count,
        "skippedUnknownPosition": dict(skipped_unknown_position),
        "defaultAge24": dict(default_age_count),
        "unknownNationality": dict(default_nationality_count),
        "coarsePositionMappings": dict(coarse_position_count),
        "unmappedRows": dict(unmapped_source_clubs),
        "bytes": OUTPUT.stat().st_size,
    }, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
