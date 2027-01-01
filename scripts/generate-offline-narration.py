#!/usr/bin/env python3
"""Gera o pacote 100% offline de narração neural pt-BR (5 vozes, 22 eventos) para o Prancheta."""
from __future__ import annotations

import asyncio
import json
from pathlib import Path
import edge_tts

ROOT = Path(__file__).resolve().parents[1]
OUT_DIR = ROOT / "public" / "assets" / "audio" / "narration"
MANIFEST_PATH = OUT_DIR / "manifest.json"

# 5 perfis vocais distintos (pt-BR neural, zero API key)
VOICE_PROFILES = {
    "narrador_calm": ("pt-BR-AntonioNeural", "+2%", "-2Hz"),
    "narrador_tense": ("pt-BR-AntonioNeural", "+9%", "+3Hz"),
    "narrador_climax": ("pt-BR-AntonioNeural", "+15%", "+7Hz"),
    "comentarista_tatico": ("pt-BR-AntonioNeural", "-4%", "-11Hz"),
    "reporter_campo": ("pt-BR-AntonioNeural", "+7%", "+4Hz"),
    "reporter_torcida": ("pt-BR-FranciscaNeural", "+4%", "+2Hz"),
    "apresentador_pos_jogo": ("pt-BR-AntonioNeural", "-6%", "-13Hz"),
}

# Cada tupla: (manifest_key, filename, profile_key, text_pt_br)
CLIPS: list[tuple[str, str, str, str]] = [
    # --- SAÍDA DE BOLA ---
    ("saida_de_bola:narrador_principal", "saida_01.mp3", "narrador_calm", "Autoriza o árbitro, bola rolando! Começa o jogo, vamos juntos nessa transmissão!"),
    ("saida_de_bola:narrador_principal", "saida_02.mp3", "narrador_calm", "Apita o árbitro! A bola já está rolando no gramado, clima de decisão no estádio!"),
    ("saida_de_bola:narrador_principal", "saida_03.mp3", "narrador_calm", "Rola a bola! Acompanha comigo cada detalhe tático dessa grande partida!"),
    ("saida_de_bola:comentarista_tatico", "saida_com_01.mp3", "comentarista_tatico", "Olho na postura inicial das duas equipes: quem controlar o meio-campo vai ditar o ritmo do primeiro tempo."),
    ("saida_de_bola:reporter_torcida", "saida_tor_01.mp3", "reporter_torcida", "A arquibancada pulsa desde o primeiro segundo! Casa cheia e bateria empurrando o time sem parar!"),

    # --- PRIMEIRO ATAQUE ---
    ("primeiro_ataque:narrador_principal", "primeiro_ataque_01.mp3", "narrador_calm", "Olha a primeira chegada com perigo! A equipe acelera pelos lados buscando abrir a defesa logo cedo."),
    ("primeiro_ataque:narrador_principal", "primeiro_ataque_02.mp3", "narrador_calm", "Trabalha a bola com velocidade no campo de ataque, primeira descida forte para testar o goleiro!"),

    # --- ATAQUE PERIGOSO ---
    ("ataque_perigoso:narrador_principal", "ataque_01.mp3", "narrador_tense", "Atenção agora! Olha o espaço que abriu na entrada da área, vem jogada de muito perigo!"),
    ("ataque_perigoso:narrador_principal", "ataque_02.mp3", "narrador_tense", "Sobe o ritmo! Acelera no corredor, deixou a marcação pra trás, invadiu a área!"),
    ("ataque_perigoso:narrador_principal", "ataque_03.mp3", "narrador_tense", "Chega com tudo no ataque! A arquibancada levanta esperando a finalização!"),
    ("ataque_perigoso:comentarista_tatico", "ataque_com_01.mp3", "comentarista_tatico", "Excelente leitura entrelinhas — a defesa demorou a recompor e cedeu espaço precioso na frente da área."),

    # --- CONTRA-ATAQUE ---
    ("contra_ataque:narrador_principal", "contra_01.mp3", "narrador_tense", "Roubou a bola e saiu em velocidade! Contra-ataque mortal, defesa toda aberta agora!"),
    ("contra_ataque:narrador_principal", "contra_02.mp3", "narrador_tense", "Transição rapidíssima! Liga o turbo no contra-golpe, três contra dois no campo de ataque!"),
    ("contra_ataque:narrador_principal", "contra_03.mp3", "narrador_tense", "Olha a resposta em velocidade! Saiu da defesa pro ataque em três toques!"),

    # --- FINALIZAÇÃO ---
    ("finalizacao:narrador_principal", "finalizacao_01.mp3", "narrador_tense", "Ajeitou o corpo e soltou a bomba! Passou tirando tinta da trave!"),
    ("finalizacao:narrador_principal", "finalizacao_02.mp3", "narrador_tense", "Bateu firme de fora da área! Finalização perigosa levando susto pro goleiro!"),
    ("finalizacao:narrador_principal", "finalizacao_03.mp3", "narrador_tense", "Subiu no terceiro andar de cabeça! Quase abre o placar nesse lance!"),

    # --- DEFESA DIFÍCIL ---
    ("defesa_dificil:narrador_principal", "defesa_01.mp3", "narrador_tense", "Espalma o goleiro! Que defesa espetacular no reflexo para salvar a equipe!"),
    ("defesa_dificil:narrador_principal", "defesa_02.mp3", "narrador_tense", "MILAGRE! O goleiro voou no cantinho e tirou uma bola que tinha endereço certo!"),
    ("defesa_dificil:narrador_principal", "defesa_03.mp3", "narrador_tense", "Gigante o goleiro! Fechou o ângulo no mano a mano e evitou o gol certo!"),
    ("defesa_dificil:comentarista_tatico", "defesa_com_01.mp3", "comentarista_tatico", "Posicionamento impecável do goleiro — leu a trajetória do chute antes mesmo do contato com a bola."),

    # --- BOLA NA TRAVE ---
    ("bola_na_trave:narrador_principal", "trave_01.mp3", "narrador_climax", "NA TRAVE! A bola explode no poste e o estádio inteiro solta um grito de susto!"),
    ("bola_na_trave:narrador_principal", "trave_02.mp3", "narrador_climax", "NO TRAVESSÃO! Que pancada absurda, o goleiro só ficou olhando!"),
    ("bola_na_trave:narrador_principal", "trave_03.mp3", "narrador_climax", "Explodiu na trave! Por milímetros a bola não morre no fundo da rede!"),

    # --- ESCANTEIO ---
    ("escanteio:narrador_principal", "escanteio_01.mp3", "narrador_calm", "Escanteio marcado! Sobem os zagueiros pra área, bola parada sempre muito perigosa."),
    ("escanteio:narrador_principal", "escanteio_02.mp3", "narrador_calm", "Vem cobrança de escanteio! A torcida sobe o volume empurrando o time na bola aérea."),
    ("escanteio:reporter_torcida", "escanteio_tor_01.mp3", "reporter_torcida", "A arquibancada levanta inteira nessa bola parada — clima de gol no estádio!"),

    # --- FALTA ---
    ("falta:narrador_principal", "falta_01.mp3", "narrador_calm", "Apita o árbitro, falta marcada! Jogada interrompida em um setor perigoso do campo."),
    ("falta:narrador_principal", "falta_02.mp3", "narrador_calm", "Chegou atrasado na dividida, falta clara! O banco de reservas reclama na beira do gramado."),

    # --- CARTÃO AMARELO ---
    ("cartao_amarelo:narrador_principal", "amarelo_01.mp3", "narrador_tense", "Pinta o cartão amarelo! Entrada dura para matar o contra-ataque, fica pendurado na partida."),
    ("cartao_amarelo:narrador_principal", "amarelo_02.mp3", "narrador_tense", "Amarelo mostrado pelo árbitro! Agora vai ter que pisar no freio nas próximas divididas."),
    ("cartao_amarelo:reporter_campo", "amarelo_cam_01.mp3", "reporter_campo", "Aqui na beira do gramado, o treinador já pede calma para não correr o risco de perder um jogador expulso."),

    # --- CARTÃO VERMELHO ---
    ("cartao_vermelho:narrador_principal", "vermelho_01.mp3", "narrador_climax", "CARTÃO VERMELHO! Tá expulso! Muda completamente o desenho tático dessa partida!"),
    ("cartao_vermelho:narrador_principal", "vermelho_02.mp3", "narrador_climax", "Expulsão direta! O árbitro não hesitou — o time vai ter que se virar com um a menos!"),
    ("cartao_vermelho:comentarista_tatico", "vermelho_com_01.mp3", "comentarista_tatico", "Com um jogador a menos, a prioridade agora é fechar as linhas de passe e reorganizar o bloco defensivo."),

    # --- SUBSTITUIÇÃO ---
    ("substituicao:narrador_principal", "sub_01.mp3", "narrador_calm", "Mexida no time! Sangue novo entrando em campo para mudar o ritmo do jogo."),
    ("substituicao:narrador_principal", "sub_02.mp3", "narrador_calm", "Substituição confirmada na beira do gramado! O técnico aposta em fôlego novo para essa etapa."),
    ("substituicao:reporter_campo", "sub_cam_01.mp3", "reporter_campo", "Aqui da área técnica, o treinador passou as últimas instruções táticas na prancheta antes de liberar a entrada."),

    # --- LESÃO ---
    ("lesao:narrador_principal", "lesao_01.mp3", "narrador_tense", "Jogo parado! Jogador caído no gramado sentindo dores, o departamento médico já foi acionado."),
    ("lesao:reporter_campo", "lesao_cam_01.mp3", "reporter_campo", "Preocupação na beira do campo — os reservas já aceleram o aquecimento caso não dê para continuar."),

    # --- GOL ---
    ("gol:narrador_principal", "gol_01.mp3", "narrador_climax", "Bateu firme — É GOOOL! No fundo da rede! Que frieza gigante na cara do goleiro, explode o estádio!"),
    ("gol:narrador_principal", "gol_02.mp3", "narrador_climax", "GOOOOL! Balança a rede! Finalização precisa sem nenhuma chance de defesa!"),
    ("gol:narrador_principal", "gol_03.mp3", "narrador_climax", "GOOOOL! Que golaço! Tira do goleiro com categoria e faz a torcida ir à loucura!"),
    ("gol:narrador_principal", "gol_04.mp3", "narrador_climax", "É REDE! GOOOOL! Jogada coletiva de manual premiada com uma finalização perfeita!"),
    ("gol:narrador_principal", "gol_05.mp3", "narrador_climax", "GOOOOL! Bola no cantinho! O estádio vem abaixo com esse momento gigante!"),
    ("gol:comentarista_tatico", "gol_com_01.mp3", "comentarista_tatico", "Olha no detalhe como a jogada nasceu: movimentação inteligente abrindo o corredor central e ataque perfeito ao espaço vazio."),
    ("gol:comentarista_tatico", "gol_com_02.mp3", "comentarista_tatico", "Merecido pelo volume ofensivo! A pressão alta forçou o erro na saída de bola e decidiu o lance."),
    ("gol:reporter_torcida", "gol_tor_01.mp3", "reporter_torcida", "É uma explosão indescritível aqui na arquibancada! A torcida canta alto e o estádio treme inteiro!"),

    # --- GOL NOS ACRÉSCIMOS ---
    ("gol_acrescimos:narrador_principal", "gol_acr_01.mp3", "narrador_climax", "NO APAGAR DAS LUZES! GOOOOL NOS ACRÉSCIMOS! Inacreditável, drama absoluto no fim do jogo!"),
    ("gol_acrescimos:narrador_principal", "gol_acr_02.mp3", "narrador_climax", "GOOOOL NO ÚLTIMO SUSPIRO! Que loucura no estádio, coração não aguenta um desfecho desses!"),
    ("gol_acrescimos:reporter_torcida", "gol_acr_tor_01.mp3", "reporter_torcida", "Ninguém acredita aqui na arquibancada! Festa ensurdecedora no apagar das luzes!"),

    # --- VIRADA ---
    ("virada:narrador_principal", "virada_01.mp3", "narrador_climax", "GOOOOL DA VIRADA! Que reação espetacular, buscou a força na raça para passar à frente no placar!"),
    ("virada:narrador_principal", "virada_02.mp3", "narrador_climax", "VIROU O JOGO! GOOOOL! Uma reviravolta épica que muda completamente a história da partida!"),
    ("virada:comentarista_tatico", "virada_com_01.mp3", "comentarista_tatico", "O mérito tático do treinador é enorme — as mexidas mudaram a cara da equipe e construíram essa virada."),

    # --- FIM DE JOGO: EMPATE ---
    ("empate:narrador_principal", "empate_01.mp3", "narrador_calm", "Fim de papo! Apita o árbitro, tudo igual no placar depois de um duelo muito equilibrado."),
    ("empate:apresentador_pos_jogo", "empate_pos_01.mp3", "apresentador_pos_jogo", "Um ponto pra cada lado num confronto intenso. O balanço tático fica aberto para a sequência da temporada."),

    # --- CLASSIFICAÇÃO / ELIMINAÇÃO / TÍTULO / REBAIXAMENTO / ACESSO ---
    ("classificacao:narrador_principal", "classif_01.mp3", "narrador_climax", "FIM DE JOGO! Classificação garantida! A torcida faz a festa celebrando a vaga na próxima fase!"),
    ("classificacao:apresentador_pos_jogo", "classif_pos_01.mp3", "apresentador_pos_jogo", "Noite inesquecível de mata-mata! Missão cumprida com maturidade competitiva e vaga assegurada."),
    ("eliminacao:narrador_principal", "elim_01.mp3", "narrador_calm", "Apita o árbitro pela última vez. Fim da linha na competição, queda dura diante da torcida."),
    ("eliminacao:apresentador_pos_jogo", "elim_pos_01.mp3", "apresentador_pos_jogo", "Eliminação pesada que cobra respostas rápidas do elenco e da comissão técnica nas próximas rodadas."),
    ("titulo:narrador_principal", "titulo_01.mp3", "narrador_climax", "ACABOU! É CAMPEÃO! Levanta a taça! Uma campanha histórica coroada com o título!"),
    ("titulo:apresentador_pos_jogo", "titulo_pos_01.mp3", "apresentador_pos_jogo", "Cai o pano de uma temporada memorável! O trabalho diário na prancheta entra definitivamente para a história do clube."),
    ("rebaixamento:narrador_principal", "reb_01.mp3", "narrador_calm", "Apito final amargo. Está confirmado o rebaixamento, noite de silêncio e cobrança forte no estádio."),
    ("acesso:narrador_principal", "acesso_01.mp3", "narrador_climax", "ACABOU! O ACESSO É REALIDADE! Festa gigante na arquibancada celebrando a volta à elite!"),
]


async def synth_one(sem: asyncio.Semaphore, filename: str, profile_key: str, text: str) -> None:
    voice, rate, pitch = VOICE_PROFILES[profile_key]
    out_path = OUT_DIR / filename
    async with sem:
        comm = edge_tts.Communicate(text=text, voice=voice, rate=rate, pitch=pitch)
        await comm.save(str(out_path))


async def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    sem = asyncio.Semaphore(6)
    tasks = [synth_one(sem, filename, profile, text) for _, filename, profile, text in CLIPS]
    await asyncio.gather(*tasks)

    clips_map: dict[str, list[str]] = {}
    for key, filename, _, _ in CLIPS:
        clips_map.setdefault(key, []).append(filename)
        # Também registra fallback sem sufixo de role para o narrador principal
        if key.endswith(":narrador_principal"):
            base_event = key.split(":", 1)[0]
            clips_map.setdefault(base_event, []).append(filename)

    manifest = {
        "version": "1.1.0",
        "voiceProfile": 'Ricardo "Rico" Mendes + Cabine 5 Vozes (Offline Neural pt-BR)',
        "offlineOnly": True,
        "basePath": "/assets/audio/narration/",
        "totalClips": len(CLIPS),
        "clips": clips_map,
    }
    MANIFEST_PATH.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    total_kb = sum(f.stat().st_size for f in OUT_DIR.glob("*.mp3")) / 1024.0
    print(f"Generated {len(CLIPS)} offline neural pt-BR clips ({total_kb:.1f} KB) in {OUT_DIR}")


if __name__ == "__main__":
    asyncio.run(main())
