#!/usr/bin/env python3
"""Generate the public, alias-based 2027 DataPack from the local private source.

The generator reads the private source but writes only the generic output. Club display
names and short names use aliases; player, coach and staff names use deterministic
near-name aliases. Known nationality variants are normalized explicitly; unknowns stay
unknown. Competition names and club/competition relationships remain unchanged.
"""
from __future__ import annotations

import copy
import json
import re
import unicodedata
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "src" / "data" / "packs" / "privateRealWorld2027_1.json"
OUTPUT = ROOT / "src" / "data" / "packs" / "fictionalWorld2027.json"
CURATED_CLUBS_PATH = ROOT / "scripts" / "curated-club-identities-2027.json"
PARTICLES = {"da", "das", "de", "del", "della", "di", "do", "dos", "du", "la", "le", "van", "von", "bin", "al"}
NAME_SUFFIXES = {"jr", "junior", "júnior", "sr", "senior", "sênior", "ii", "iii", "iv"}
NATIONALITY_ALIASES = {
    "albania": "Albânia",
    "armenia": "Armênia",
    "australia": "Austrália",
    "austria": "Áustria",
    "belgica": "Bélgica",
    "benin": "Benim",
    "bolivia": "Bolívia",
    "bosnia-herzegovina": "Bósnia e Herzegovina",
    "brazil": "Brasil",
    "bulgaria": "Bulgária",
    "cape verde islands": "Cabo Verde",
    "central african republic": "República Centro-Africana",
    "china pr": "China",
    "colombia": "Colômbia",
    "comoros": "Comores",
    "congo": "República do Congo",
    "congo dr": "República Democrática do Congo",
    "dr congo": "República Democrática do Congo",
    "dominican republic": "República Dominicana",
    "ecuador": "Equador",
    "england": "Inglaterra",
    "equatorial guinea": "Guiné Equatorial",
    "estonia": "Estônia",
    "france": "França",
    "gabon": "Gabão",
    "gambia": "Gâmbia",
    "georgia": "Geórgia",
    "guadeloupe": "Guadalupe",
    "guinea": "Guiné",
    "guinea-bissau": "Guiné-Bissau",
    "holanda": "Países Baixos",
    "holland": "Países Baixos",
    "indonesia": "Indonésia",
    "italy": "Itália",
    "japan": "Japão",
    "jordan": "Jordânia",
    "kenya": "Quênia",
    "latvia": "Letônia",
    "lithuania": "Lituânia",
    "luxembourg": "Luxemburgo",
    "malaysia": "Malásia",
    "martinique": "Martinica",
    "mauritania": "Mauritânia",
    "mozambique": "Moçambique",
    "netherlands": "Países Baixos",
    "new zealand": "Nova Zelândia",
    "niger": "Níger",
    "nigeria": "Nigéria",
    "north macedonia": "Macedônia do Norte",
    "paraguay": "Paraguai",
    "philippines": "Filipinas",
    "poland": "Polônia",
    "romania": "Romênia",
    "russia": "Rússia",
    "saudi arabia": "Arábia Saudita",
    "sierra leone": "Serra Leoa",
    "spain": "Espanha",
    "sweden": "Suécia",
    "switzerland": "Suíça",
    "tanzania": "Tanzânia",
    "thailand": "Tailândia",
    "turkey": "Turquia",
    "united states": "Estados Unidos",
    "uruguay": "Uruguai",
    "uzbekistan": "Uzbequistão",
    "zambia": "Zâmbia",
    "unknown": "Desconhecida",
    "n/a": "Desconhecida",
}
LEGACY_CLUB_ALIASES = {
    "CR Flamengo": "Rubro-Negro Carioca",
    "SE Palmeiras": "Alviverde Paulista",
    "Botafogo FR": "Estrela Solitária",
    "Clube Atlético Mineiro": "Alvinegro das Gerais",
    "São Paulo FC": "Tricolor do Morumbi",
    "SC Internacional": "Colorado Gaúcho",
    "SC Corinthians Paulista": "Atlético Paulistano",
    "Cruzeiro EC": "Celeste Mineiro",
    "Fluminense FC": "Fluminense das Laranjeiras",
    "Grêmio FBPA": "Tricolor do Sul",
    "Coritiba FBC": "Alviverde Paranaense",
    "Figueirense FC": "Furacão do Estreito",
    "AA Ponte Preta": "Ponte Campineira",
    "ABC FC": "Alvinegro Potiguar",
    "Tombense FC": "Gavião da Mata",
    "CR Vasco da Gama": "Gigante da Colina",
    "Guarani FC": "Bugre Campineiro",
    "Clube Náutico Capibaribe": "Timbu Pernambucano",
    "América FC-RN": "Mecão Potiguar",
    "GE Brasil de Pelotas": "Xavante Gaúcho",
    "EC Juventude": "Juventude Serrana",
    "Atlético Clube Goianiense": "Dragão Goiano",
    "Joinville EC": "Tricolor do Norte SC",
    "Goiás EC": "Esmeraldino Goiano",
    "Avaí FC": "Leão da Ilha SC",
    "EC Vitória": "Leão da Barra",
    "Sport Club do Recife": "Leão da Ilha",
    "Santa Cruz FC": "Tricolor do Arruda",
    "Fortaleza EC": "Leão do Nordeste",
    "América Futebol Clube": "Coelho Mineiro",
    "Red Bull Bragantino": "Bragança Paulista FC",
    "Ceará SC": "Alvinegro Cearense",
    "Club Athletico Paranaense": "Furacão Paranaense",
    "Londrina EC": "Tubarão do Norte",
    "EC Bahia": "Esquadrão Baiano",
    "AD Confiança": "Dragão Sergipano",
    "Paysandu SC": "Bicolor Amazônico",
    "Clube do Remo": "Leão Azul Paraense",
    "Criciúma EC": "Tigre Catarinense",
    "Manaus FC": "Onça do Norte",
    "AA Aparecidense": "Camaleão do Cerrado",
    "Centro Sportivo Alagoano": "Galo das Alagoas",
    "Botafogo FC-PB": "Belo Paraibano",
    "Cuiabá EC": "Tigre do Pantanal",
    "Santos FC": "Peixe do Litoral",
}
COLOR_WORDS = {
    "black": "preto",
    "blue": "azul",
    "gold": "dourado",
    "green": "verde",
    "red": "rubro",
    "white": "branco",
    "yellow": "amarelo",
    "orange": "laranja",
    "purple": "violeta",
    "other": "colorido",
}


def normalized(value: str) -> str:
    decomposed = unicodedata.normalize("NFKD", value)
    return "".join(char for char in decomposed if not unicodedata.combining(char)).casefold()


def canonical_nationality(value: Any) -> Any:
    if not isinstance(value, str) or not value.strip():
        return value
    return NATIONALITY_ALIASES.get(normalized(value), value.strip())


def match_case(source: str, replacement: str) -> str:
    if source.isupper():
        return replacement.upper()
    if source[:1].isupper():
        return replacement[:1].upper() + replacement[1:]
    return replacement.casefold()


def alias_first(token: str) -> str:
    key = normalized(token)
    if key == "lucas":
        return match_case(token, "Luquita")
    if key in {"joao", "joão"}:
        return match_case(token, "Joazinho")
    if key == "pedro":
        return match_case(token, "Pedrinho")
    if len(token) <= 2:
        return match_case(token, token + "ito")
    if key.endswith("o"):
        return match_case(token, token[:-1] + "inho")
    if key.endswith("a"):
        return match_case(token, token[:-1] + "ita")
    if key.endswith("s"):
        return match_case(token, token[:-1] + "ita")
    if key.endswith("r"):
        return match_case(token, token + "ito")
    return match_case(token, token + "inho")


def alias_last(token: str) -> str:
    key = normalized(token)
    if key == "moura":
        return match_case(token, "Mourias")
    if len(token) <= 2:
        return match_case(token, token + "a")
    if key.endswith("a"):
        return match_case(token, token[:-1] + "ias")
    if key.endswith("o"):
        return match_case(token, token[:-1] + "os")
    if key.endswith("s"):
        return match_case(token, token + "io")
    if key.endswith("z"):
        return match_case(token, token[:-1] + "s")
    if key.endswith("y"):
        return match_case(token, token[:-1] + "i")
    if key.endswith("e"):
        return match_case(token, token[:-1] + "es")
    return match_case(token, token + "a")


def alias_name(name: str) -> str:
    """Keep the name's recognizable shape while changing its given and family names."""
    spans = list(re.finditer(r"[^\W_]+", name, flags=re.UNICODE))
    if not spans:
        return name
    words = [match.group(0) for match in spans]
    eligible = [
        index
        for index, word in enumerate(words)
        if normalized(word) not in PARTICLES | NAME_SUFFIXES
    ]
    if not eligible:
        eligible = [0]
    first_index = eligible[0]
    last_index = eligible[-1]
    replacements: dict[int, str] = {first_index: alias_first(words[first_index])}
    if last_index != first_index:
        replacements[last_index] = alias_last(words[last_index])
    result = name
    for index in reversed(sorted(replacements)):
        match = spans[index]
        result = result[: match.start()] + replacements[index] + result[match.end() :]
    if normalized(result) == normalized(name):
        match = spans[last_index]
        result = result[: match.start()] + alias_last(words[last_index] + "x") + result[match.end() :]
    return result


def alias_short_name(name: str) -> str:
    words = re.findall(r"[^\W_]+", name, flags=re.UNICODE)
    eligible = [word for word in words if normalized(word) not in PARTICLES | NAME_SUFFIXES]
    if len(eligible) < 2 or (words and normalized(words[-1]) in NAME_SUFFIXES):
        return name
    return f"{eligible[0][0]}. {eligible[-1]}"


def color_bucket(value: str) -> str:
    raw = value.strip().lstrip("#")
    if len(raw) != 6:
        return "other"
    red, green, blue = (int(raw[index : index + 2], 16) for index in (0, 2, 4))
    highest = max(red, green, blue)
    lowest = min(red, green, blue)
    if highest < 75:
        return "black"
    if lowest > 205:
        return "white"
    if red > 165 and green > 135 and blue < 145:
        return "gold"
    if red > 155 and green > 65 and blue < 75:
        return "orange"
    if red > green * 1.35 and red > blue * 1.3:
        return "red"
    if green > red * 1.2 and green > blue * 1.12:
        return "green"
    if blue > red * 1.18 and blue > green * 1.04:
        return "blue"
    if red > 145 and blue > 120 and green < 135:
        return "purple"
    if highest - lowest < 35 and highest < 205:
        return "black"
    return "other"


def club_color_epithet(club: dict[str, Any]) -> str:
    colors = club.get("colors") if isinstance(club.get("colors"), dict) else {}
    buckets = [color_bucket(str(colors.get(key, ""))) for key in ("primary", "secondary", "accent")]
    primary, secondary, _accent = buckets
    pair = {primary, secondary}
    if {"red", "black"} <= pair:
        return "Rubro-Negro"
    if {"green", "white"} <= pair:
        return "Alviverde"
    if {"black", "white"} <= pair:
        return "Alvinegro"
    if {"gold", "black"} <= pair or {"yellow", "black"} <= pair:
        return "Aurinegro"
    if {"blue", "black"} <= pair:
        return "Azul-Negro"
    if {"blue", "white"} <= pair:
        return "Azul e Branco"
    if {"red", "white"} <= pair:
        return "Rubro-Branco"
    if {"red", "green"} <= pair:
        return "Rubro-Verde"
    non_neutral = {value for value in buckets if value not in {"black", "white", "other"}}
    if len(non_neutral) >= 3 or ("white" in buckets and {"red", "blue"} <= set(buckets)):
        return "Tricolor"
    first = COLOR_WORDS.get(primary, "colorido")
    second = COLOR_WORDS.get(secondary, "branco")
    return f"{first.capitalize()} e {second}"


def unique_club_alias(base: str, used: set[str]) -> str:
    candidate = base
    for qualifier in ("Central", "Norte", "Sul", "Leste", "Oeste", "Serrano", "Portuário", "Metropolitano"):
        if normalized(candidate) not in used:
            return candidate
        if " de " in base:
            epithet, city = base.split(" de ", 1)
            candidate = f"{epithet} {qualifier} de {city}"
        else:
            candidate = f"{base} {qualifier}"
    suffix = 2
    candidate = f"{base} {suffix}"
    while normalized(candidate) in used:
        suffix += 1
        candidate = f"{base} {suffix}"
    return candidate


def load_curated_club_identities() -> dict[str, dict[str, Any]]:
    if not CURATED_CLUBS_PATH.exists():
        return {}
    raw = json.loads(CURATED_CLUBS_PATH.read_text(encoding="utf-8"))
    return {normalized(name): entry for name, entry in raw.items() if isinstance(entry, dict)}


def build_club_aliases(clubs: list[dict[str, Any]]) -> dict[str, tuple[str, str]]:
    curated_by_name = load_curated_club_identities()
    legacy_by_name = {normalized(source): alias for source, alias in LEGACY_CLUB_ALIASES.items()}
    source_short_names = {normalized(str(club.get("shortName", ""))) for club in clubs}
    assigned: dict[str, str] = {}
    assigned_shorts: dict[str, str] = {}
    used_names: set[str] = set()
    used_short_names: set[str] = set()

    for club in clubs:
        key = normalized(str(club.get("name", "")))
        curated = curated_by_name.get(key)
        if curated and isinstance(curated.get("ficName"), str):
            fic_name = curated["ficName"].strip()
            if fic_name and normalized(fic_name) not in used_names:
                assigned[club["id"]] = fic_name
                used_names.add(normalized(fic_name))
                fic_short = str(curated.get("ficShort", "")).strip().upper()
                if (
                    re.fullmatch(r"[A-Z]{3}", fic_short)
                    and not fic_short.startswith("FIC")
                    and normalized(fic_short) not in used_short_names
                    and normalized(fic_short) not in source_short_names
                ):
                    assigned_shorts[club["id"]] = fic_short
                    used_short_names.add(normalized(fic_short))
                continue
        legacy = legacy_by_name.get(key)
        if legacy and normalized(legacy) not in used_names:
            assigned[club["id"]] = legacy
            used_names.add(normalized(legacy))

    for club in clubs:
        if club["id"] in assigned:
            continue
        raw_city = str(club.get("city") or "").strip()
        if not raw_city or "nao informad" in normalized(raw_city):
            raw_city = str(club.get("country") or "Brasil").strip()
        base = f"{club_color_epithet(club)} de {raw_city}"
        alias = unique_club_alias(base, used_names)
        assigned[club["id"]] = alias
        used_names.add(normalized(alias))

    aliases: dict[str, tuple[str, str]] = {}
    for club in clubs:
        alias = assigned[club["id"]]
        if club["id"] in assigned_shorts:
            aliases[club["id"]] = (alias, assigned_shorts[club["id"]])
            continue
        words = [word for word in re.findall(r"[^\W_]+", alias, flags=re.UNICODE) if normalized(word) not in PARTICLES]
        code = "".join(word[0] for word in words[:3]).upper() or "GEN"
        if normalized(code) in source_short_names or len(code) < 3:
            letters = "".join(re.findall(r"[A-Z]", normalized(alias).upper()))
            code = (letters + "XYZ")[:3]
        base_code = code
        suffix = 2
        while normalized(code) in used_short_names or normalized(code) in source_short_names:
            code = f"{base_code}{suffix}"
            suffix += 1
        used_short_names.add(normalized(code))
        aliases[club["id"]] = (alias, code)
    return aliases


def remap_ids(pack: dict[str, Any]) -> None:
    club_map = {club["id"]: f"fic27-club-{index + 1:03d}" for index, club in enumerate(pack.get("clubs", []))}
    competition_map = {
        competition["id"]: f"fic27-comp-{index + 1:02d}"
        for index, competition in enumerate(pack.get("competitions", []))
    }
    club_aliases = build_club_aliases(pack.get("clubs", []))
    aliases_by_source_name = {
        normalized(str(club.get("name", ""))): club_aliases[club["id"]][0]
        for club in pack.get("clubs", [])
    }

    def alias_club_reference(value: Any) -> Any:
        if not isinstance(value, str):
            return value
        return aliases_by_source_name.get(normalized(value), value)

    for club in pack.get("clubs", []):
        source_id = club["id"]
        club["name"], club["shortName"] = club_aliases[source_id]
        club["id"] = club_map[source_id]
        for field in ("competitionId", "leagueId"):
            if club.get(field) in competition_map:
                club[field] = competition_map[club[field]]
        if isinstance(club.get("rivalries"), list):
            club["rivalries"] = [club_map.get(club_id, club_id) for club_id in club["rivalries"]]
        for record in club.get("history", []):
            if isinstance(record, dict):
                for field in ("winnerClubName", "runnerUpClubName"):
                    if field in record:
                        record[field] = alias_club_reference(record[field])
        if isinstance(club.get("coachName"), str):
            club["coachName"] = alias_name(club["coachName"])

    for competition in pack.get("competitions", []):
        competition["id"] = competition_map[competition["id"]]
        if isinstance(competition.get("clubIds"), list):
            competition["clubIds"] = [club_map.get(club_id, club_id) for club_id in competition["clubIds"]]

    for index, player in enumerate(pack.get("players", []), start=1):
        player["id"] = f"fic27-player-{index:05d}"
        player["name"] = alias_name(player["name"])
        player["shortName"] = alias_short_name(player["name"])
        player["nationality"] = canonical_nationality(player.get("nationality"))
        if player.get("clubId") in club_map:
            player["clubId"] = club_map[player["clubId"]]
        for season in player.get("seasonHistory", []):
            if season.get("clubId") in club_map:
                season["clubId"] = club_map[season["clubId"]]
            if "clubName" in season:
                season["clubName"] = alias_club_reference(season["clubName"])
        for transfer in player.get("transferHistory", []):
            for field in ("fromClubName", "toClubName"):
                if field in transfer:
                    transfer[field] = alias_club_reference(transfer[field])

    for index, staff in enumerate(pack.get("staff", []), start=1):
        staff["id"] = f"fic27-staff-{index:04d}"
        if isinstance(staff.get("name"), str):
            staff["name"] = alias_name(staff["name"])
        if staff.get("clubId") in club_map:
            staff["clubId"] = club_map[staff["clubId"]]

    for index, team in enumerate(pack.get("nationalTeams", []), start=1):
        team["id"] = f"fic27-national-{index:02d}"
        if isinstance(team.get("coachName"), str) and team["coachName"] != "Técnico não definido":
            team["coachName"] = alias_name(team["coachName"])

    if isinstance(pack.get("defaultCoach"), dict) and isinstance(pack["defaultCoach"].get("name"), str):
        pack["defaultCoach"]["name"] = alias_name(pack["defaultCoach"]["name"])

    def rewrite_club_name_values(value: Any) -> Any:
        if isinstance(value, dict):
            for key, child in list(value.items()):
                value[key] = rewrite_club_name_values(child)
            return value
        if isinstance(value, list):
            for index, child in enumerate(value):
                value[index] = rewrite_club_name_values(child)
            return value
        return alias_club_reference(value)

    rewrite_club_name_values(pack)

    # Private historical records can contain real top-scorer identities; the generic
    # edition starts fresh and does not carry those names into its public data.
    pack["historicalRecords"] = []


def main() -> None:
    if not SOURCE.exists():
        raise SystemExit(f"Private source pack not found: {SOURCE}")
    source_pack = json.loads(SOURCE.read_text(encoding="utf-8"))
    pack = copy.deepcopy(source_pack)
    source_player_names = [player["name"] for player in source_pack.get("players", [])]
    source_club_names = [club["name"] for club in source_pack.get("clubs", [])]
    source_club_short_names = [str(club.get("shortName", "")) for club in source_pack.get("clubs", [])]

    pack["id"] = "prancheta-fictional-2027-world"
    pack["name"] = "Universo Fictício Prancheta 2027 — Mundo Completo"
    pack["profile"] = "fictional"
    pack["season"] = 2027
    pack["region"] = "mundo"
    pack["source"] = "Prancheta — universo ficcional da temporada 2027"
    pack["version"] = "2027.1"
    remap_ids(pack)

    output_player_names = [player["name"] for player in pack.get("players", [])]
    if len(source_player_names) != len(output_player_names):
        raise SystemExit("Player count changed during the fictional pack transform.")
    if any(normalized(original) == normalized(alias) for original, alias in zip(source_player_names, output_player_names)):
        raise SystemExit("At least one player kept the source name after aliasing.")
    output_club_names = [club["name"] for club in pack.get("clubs", [])]
    output_club_short_names = [str(club.get("shortName", "")) for club in pack.get("clubs", [])]
    if len(source_club_names) != len(output_club_names):
        raise SystemExit("Club count changed during the fictional pack transform.")
    if len({normalized(name) for name in output_club_names}) != len(output_club_names):
        raise SystemExit("Club aliases are not unique.")
    if any(normalized(original) == normalized(alias) for original, alias in zip(source_club_names, output_club_names)):
        raise SystemExit("At least one club kept its source name after aliasing.")
    if len({normalized(name) for name in output_club_short_names}) != len(output_club_short_names):
        raise SystemExit("Club short-name aliases are not unique.")
    if any(normalized(original) == normalized(alias) for original, alias in zip(source_club_short_names, output_club_short_names)):
        raise SystemExit("At least one club kept its source short name after aliasing.")
    source_ids = {
        item.get("id")
        for key in ("clubs", "players", "competitions")
        for item in source_pack.get(key, [])
    }
    output_ids = {
        item.get("id")
        for key in ("clubs", "players", "competitions")
        for item in pack.get(key, [])
    }
    if source_ids & output_ids:
        raise SystemExit("A source ID survived the fictional pack transform.")
    if any(
        "real-" in str(item.get("id", ""))
        for key in ("clubs", "players", "competitions")
        for item in pack.get(key, [])
    ):
        raise SystemExit("A private-style ID survived the fictional pack transform.")

    OUTPUT.write_text(json.dumps(pack, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    sample = next((player["name"] for player in pack["players"] if "Luquita" in player["name"]), "not found")
    print(f"Generated {OUTPUT}")
    print(f"Season={pack['season']} version={pack['version']} clubs={len(pack['clubs'])} players={len(pack['players'])} competitions={len(pack['competitions'])}")
    print(f"Requested-style alias sample: {sample}")


if __name__ == "__main__":
    main()
