import { detectVariants, inferAssetCategory, normalizeAssetKey } from './normalizer';
import type { AssetManifestEntry } from './types';

const WORKSPACE_IMAGE_FILES: Array<{
  originalName: string;
  localPath: string;
  usage: 'used' | 'unused';
  notes: string;
}> = [
  {
    originalName: 'logo_prancheta_7904ff49.jpeg',
    localPath: '/assets/aistudio/logo_prancheta_7904ff49.jpeg',
    usage: 'used',
    notes: 'Emblema oficial do Prancheta exibido no menu principal e cabeçalho.',
  },
  {
    originalName: 'fundo_est_dio_de_dia_16_9_d0dd9170.jpeg',
    localPath: '/assets/aistudio/fundo_est_dio_de_dia_16_9_d0dd9170.jpeg',
    usage: 'used',
    notes: 'Fundo principal da Direção Estádio (16:9).',
  },
  {
    originalName: 'fundo_vesti_rio_16_9_14630806.jpeg',
    localPath: '/assets/aistudio/fundo_vesti_rio_16_9_14630806.jpeg',
    usage: 'used',
    notes: 'Fundo da tela interativa de intervalo e vestiário.',
  },
  {
    originalName: 'fundo_centro_de_treinamento_16_9_5b502417.jpeg',
    localPath: '/assets/aistudio/fundo_centro_de_treinamento_16_9_5b502417.jpeg',
    usage: 'used',
    notes: 'Fundo do módulo de treinos e microciclo.',
  },
  {
    originalName: 'fundo_sala_de_coletiva_16_9_0290355e.jpeg',
    localPath: '/assets/aistudio/fundo_sala_de_coletiva_16_9_0290355e.jpeg',
    usage: 'used',
    notes: 'Fundo da sala de coletiva de imprensa.',
  },
  {
    originalName: 'escudos_fict_cios_8x_63b79554.jpeg',
    localPath: '/assets/aistudio/escudos_fict_cios_8x_63b79554.jpeg',
    usage: 'used',
    notes: 'Folha de referência dos escudos fictícios originais.',
  },
  {
    originalName: 'trof_us_originais_6x_d0726efd.jpeg',
    localPath: '/assets/aistudio/trof_us_originais_6x_d0726efd.jpeg',
    usage: 'used',
    notes: 'Folha de troféus originais da sala de troféus.',
  },
];

const WORKSPACE_HTML_SCREENS = [
  'base_prancheta_4bb86a8c.html',
  'calend_rio_prancheta_9285ea3a.html',
  'classifica_o_prancheta_034081a7.html',
  'coletiva_prancheta_dba4be45.html',
  'comiss_o_t_cnica_prancheta_9d8fd215.html',
  'configura_es_prancheta_2f54f71a.html',
  'contratos_prancheta_d5dc5245.html',
  'conversa_com_jogador_prancheta_b102b27a.html',
  'criar_t_cnico_prancheta_a18ac1fb.html',
  'dashboard_mobile_retrato_prancheta_c831efcc.html',
  'diretoria_prancheta_623e45ce.html',
  'elenco_prancheta_8d409a0f.html',
  'escala_o_prancheta_104712aa.html',
  'escolher_clube_prancheta_da19b823.html',
  'estados_de_sistema_prancheta_fbac3a46.html',
  'ficha_do_jogador_prancheta_b86ee73e.html',
  'fim_de_temporada_prancheta_69c5ec65.html',
  'finan_as_prancheta_3d90d1c0.html',
  'intervalo_prancheta_35447892.html',
  'menu_principal_prancheta__1__87eefa06.html',
  'navegador_de_ligas_prancheta_27f5f26d.html',
  'negocia_o_prancheta_a9e87e1e.html',
  'partida_ao_vivo_prancheta_b91287f4.html',
  'pr_jogo_prancheta_afebfc1c.html',
  'resultado_prancheta_3c3b9808.html',
  'salvar_e_carregar_prancheta_4073ef77.html',
  't_tica_prancheta_156ea617.html',
  'torcida_e_imprensa_prancheta_db054174.html',
  'transfer_ncias_prancheta_35ea66c3.html',
  'treino_prancheta_0958b555.html',
  'trof_us_prancheta_15b94b21.html',
];

export const WORKSPACE_ASSET_MANIFEST: AssetManifestEntry[] = [
  ...WORKSPACE_IMAGE_FILES.map((item) => {
    const inferred = inferAssetCategory(item.originalName, 'public/assets/aistudio', 'image/jpeg');
    return {
      id: `local-img-${normalizeAssetKey(item.originalName)}`,
      originalName: item.originalName,
      normalizedKey: normalizeAssetKey(item.originalName),
      localPath: item.localPath,
      mimeType: 'image/jpeg',
      fileSize: 0,
      aspectRatio: item.originalName.includes('16_9') ? '16:9' : '1:1',
      hash: `workspace-${normalizeAssetKey(item.originalName)}`,
      category: inferred.category,
      entityType: inferred.entityType,
      variants: detectVariants(item.originalName),
      origin: 'workspace-local' as const,
      profile: 'fictional' as const,
      license: 'own' as const,
      author: 'Prancheta Studio (Original)',
      importStatus: 'imported' as const,
      usageStatus: item.usage,
      notes: item.notes,
    };
  }),
  ...WORKSPACE_HTML_SCREENS.map((fileName) => ({
    id: `local-html-${normalizeAssetKey(fileName)}`,
    originalName: fileName,
    normalizedKey: normalizeAssetKey(fileName),
    localPath: `/assets/aistudio/${fileName}`,
    mimeType: 'text/html',
    fileSize: 0,
    hash: `workspace-html-${normalizeAssetKey(fileName)}`,
    category: 'html-screen' as const,
    entityType: 'screen' as const,
    variants: detectVariants(fileName),
    origin: 'workspace-local' as const,
    profile: 'fictional' as const,
    license: 'own' as const,
    author: 'Prancheta Stitch Reference',
    importStatus: 'imported' as const,
    usageStatus: 'used' as const,
    notes: 'Tela de referência Stitch convertida em componente React/TypeScript.',
  })),
];
