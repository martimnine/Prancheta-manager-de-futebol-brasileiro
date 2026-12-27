import type { DataProfileId } from '../data/packs/types';
import { isPublicLicenseApproved } from './normalizer';
import type { AssetLicenseType } from './types';

export interface CreditRecord {
  id: string;
  title: string;
  category: 'ui-image' | 'html-reference' | 'audio' | 'font' | 'private-drive';
  author: string;
  license: AssetLicenseType;
  sourceUrl?: string;
  version?: string;
  profile: DataProfileId;
  approvedForPublic: boolean;
  notes?: string;
}

export const ASSET_CREDITS: CreditRecord[] = [
  {
    id: 'credit-prancheta-visuals',
    title: 'Identidade Visual Direção Estádio (Logo, Estádio, Vestiário, CT, Coletiva, Escudos e Troféus)',
    category: 'ui-image',
    author: 'Prancheta Studio (Acervo Original)',
    license: 'own',
    version: '2.0',
    profile: 'fictional',
    approvedForPublic: true,
    notes: 'Assets originais fictícios em public/assets/aistudio/*.jpeg.',
  },
  {
    id: 'credit-prancheta-audio',
    title: 'Motor Sonoro de Estádio em Camadas (Apito, Torcida, Ataque, Gol e UI)',
    category: 'audio',
    author: 'Prancheta Studio (Síntese Web Audio API)',
    license: 'own',
    version: '1.0',
    profile: 'fictional',
    approvedForPublic: true,
    notes: 'Áudio sintetizado localmente via Web Audio API sem amostras protegidas de transmissões.',
  },
  {
    id: 'credit-fonts-barlow',
    title: 'Barlow Condensed, Source Sans 3 e IBM Plex Mono (@fontsource)',
    category: 'font',
    author: 'Fontsource / SIL Open Font License',
    license: 'cc0',
    sourceUrl: 'https://fontsource.org/',
    version: '5.x',
    profile: 'fictional',
    approvedForPublic: true,
    notes: 'Tipografia empacotada localmente para funcionamento offline no PWA.',
  },
  {
    id: 'credit-lucide-icons',
    title: 'Ícones de Interface Lucide React',
    category: 'ui-image',
    author: 'Lucide Contributors (ISC License)',
    license: 'cc0',
    sourceUrl: 'https://lucide.dev/',
    version: '0.546.0',
    profile: 'fictional',
    approvedForPublic: true,
    notes: 'Ícones vetoriais permissivos empacotados no bundle.',
  },
  {
    id: 'credit-drive-private',
    title: 'Biblioteca Privada do Google Drive (Escudos, Retratos, Uniformes e HTMLs do Usuário)',
    category: 'private-drive',
    author: 'Usuário (Conta Google Drive conectada)',
    license: 'private-drive',
    sourceUrl: 'https://drive.google.com/drive/folders/1SXdnV97JoQCmBjUHhJUpNyTMc1udvdvR',
    profile: 'private-real',
    approvedForPublic: false,
    notes: 'Exclusivo do perfil private-real. Nunca redistribuído nem misturado no perfil fictício.',
  },
];

export function auditAssetLicense(
  license: AssetLicenseType,
  profile: DataProfileId
): { status: 'approved' | 'pending' | 'rejected'; reason: string } {
  if (profile === 'private-real' && license === 'private-drive') {
    return {
      status: 'approved',
      reason: 'Permitido exclusivamente na carreira privada local (private-real).',
    };
  }
  if (isPublicLicenseApproved(license)) {
    return {
      status: 'approved',
      reason:
        license === 'cc-by'
          ? 'Aprovado com atribuição obrigatória em ASSET_CREDITS.md.'
          : 'Aprovado para pacote público distribuível.',
    };
  }
  if (license === 'cc-by-sa') {
    return {
      status: 'pending',
      reason: 'Exige revisão manual de compatibilidade Share-Alike antes da distribuição.',
    };
  }
  return {
    status: 'rejected',
    reason: `Licença "${license}" bloqueada automaticamente no pacote público (NC/ND/GPL/Desconhecida).`,
  };
}
