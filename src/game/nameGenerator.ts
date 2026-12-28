// Pure deterministic Brazilian football name generator (zero placeholder fallbacks)

export const BRAZILIAN_FIRST_NAMES = [
  'Lucas', 'Matheus', 'Gabriel', 'Rafael', 'Bruno', 'Felipe', 'Gustavo', 'Rodrigo',
  'Thiago', 'Leonardo', 'Diego', 'Danilo', 'Henrique', 'Caio', 'Igor', 'Vinícius',
  'Pedro', 'João', 'Eduardo', 'Marcelo', 'André', 'Cauã', 'Murilo', 'Enzo',
  'Breno', 'Nicolas', 'Arthur', 'Fernando', 'Guilherme', 'Samuel', 'Vítor', 'Renan',
  'Luan', 'Yuri', 'Otávio', 'Heitor', 'Ruan', 'Kauan', 'Sávio', 'Wallace',
  'Douglas', 'Everton', 'Fábio', 'Leandro', 'Luciano', 'Márcio', 'Mateus', 'Maurício',
  'Patrick', 'Paulo', 'Raul', 'Renato', 'Ricardo', 'Rogério', 'Sérgio', 'Tiago',
  'Wagner', 'Wesley', 'Willian', 'Alan', 'Alex', 'Bernardo', 'César', 'Cláudio',
  'Cristiano', 'Daniel', 'Davi', 'Edson', 'Elias', 'Erick', 'Flávio', 'Francisco',
  'Gilberto', 'Hugo', 'Ítalo', 'Jeferson', 'Jonathan', 'Júlio', 'Kaique', 'Kleber',
  'Luiz', 'Marcos', 'Miguel', 'Nathan', 'Pablo', 'Ramon', 'Robson', 'Talles',
  'Victor', 'Weverton', 'Cássio', 'Danrlei', 'Jean', 'Léo', 'Róger', 'Zé',
] as const;

export const BRAZILIAN_LAST_NAMES = [
  'Silva', 'Santos', 'Oliveira', 'Souza', 'Pereira', 'Costa', 'Rodrigues', 'Almeida',
  'Nascimento', 'Lima', 'Araújo', 'Fernandes', 'Carvalho', 'Gomes', 'Martins', 'Rocha',
  'Ribeiro', 'Alves', 'Monteiro', 'Mendes', 'Barros', 'Freitas', 'Barbosa', 'Cardoso',
  'Teixeira', 'Correia', 'Dias', 'Moreira', 'Nogueira', 'Campos', 'Farias', 'Pinto',
  'Batista', 'Machado', 'Vieira', 'Cavalcanti', 'Lopes', 'Rezende', 'Peixoto', 'Borges',
  'Andrade', 'Azevedo', 'Bezerra', 'Brito', 'Cabral', 'Caldeira', 'Camargo', 'Castro',
  'Chaves', 'Coelho', 'Cunha', 'Dantas', 'Duarte', 'Esteves', 'Ferreira', 'Figueiredo',
  'Fonseca', 'Franco', 'Furtado', 'Garcia', 'Guedes', 'Guimarães', 'Lacerda', 'Leite',
  'Macedo', 'Magalhães', 'Marques', 'Medeiros', 'Meireles', 'Melo', 'Menezes', 'Miranda',
  'Moraes', 'Moura', 'Neves', 'Nunes', 'Pacheco', 'Paiva', 'Pinheiro', 'Pires',
  'Queiroz', 'Ramos', 'Reis', 'Sampaio', 'Santana', 'Siqueira', 'Soares', 'Tavares',
  'Toledo', 'Torres', 'Valente', 'Vargas', 'Vasconcelos', 'Viana', 'Xavier',
] as const;

const SUFFIXES = ['Júnior', 'Filho', 'Neto'] as const;

const PLACEHOLDER_NAME_RE = /^(?:Atleta|Prof\.)\s+[a-z0-9_-]+$/i;

function hashStringToUint32(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

export function isPlaceholderPersonName(name: string | undefined | null): boolean {
  if (!name) return true;
  return PLACEHOLDER_NAME_RE.test(name.trim());
}

export function formatShortPersonName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/);
  if (parts.length < 2) return fullName.trim();
  return `${parts[0][0]}. ${parts[parts.length - 1]}`;
}

/**
 * Generates a unique, realistic Brazilian name deterministically.
 * Never returns placeholder labels like "Atleta fa-2" or "Prof. club-st-1".
 */
export function pickUniqueBrazilianName(
  rng: () => number,
  usedNames: Set<string>,
  seedKey: string
): string {
  // 1) Standard First + Last (96 x 95 = 9,120 combinations)
  for (let attempt = 0; attempt < 48; attempt++) {
    const f = BRAZILIAN_FIRST_NAMES[Math.floor(rng() * BRAZILIAN_FIRST_NAMES.length)];
    const l = BRAZILIAN_LAST_NAMES[Math.floor(rng() * BRAZILIAN_LAST_NAMES.length)];
    const candidate = `${f} ${l}`;
    if (!usedNames.has(candidate)) {
      usedNames.add(candidate);
      return candidate;
    }
  }

  // 2) Compound Brazilian surname First + Last1 + Last2 (~860,000 combinations)
  for (let attempt = 0; attempt < 64; attempt++) {
    const f = BRAZILIAN_FIRST_NAMES[Math.floor(rng() * BRAZILIAN_FIRST_NAMES.length)];
    const l1 = BRAZILIAN_LAST_NAMES[Math.floor(rng() * BRAZILIAN_LAST_NAMES.length)];
    const l2 = BRAZILIAN_LAST_NAMES[Math.floor(rng() * BRAZILIAN_LAST_NAMES.length)];
    if (l1 === l2) continue;
    const candidate = `${f} ${l1} ${l2}`;
    if (!usedNames.has(candidate)) {
      usedNames.add(candidate);
      return candidate;
    }
  }

  // 3) Deterministic hash-indexed sweep (guaranteed non-placeholder)
  const baseHash = hashStringToUint32(seedKey);
  for (let step = 0; step < 500; step++) {
    const h = (baseHash + step * 2654435761) >>> 0;
    const f = BRAZILIAN_FIRST_NAMES[h % BRAZILIAN_FIRST_NAMES.length];
    const l1 = BRAZILIAN_LAST_NAMES[(h >>> 7) % BRAZILIAN_LAST_NAMES.length];
    const l2 = BRAZILIAN_LAST_NAMES[(h >>> 14) % BRAZILIAN_LAST_NAMES.length];
    const suffix = SUFFIXES[step % SUFFIXES.length];
    const candidate = l1 !== l2 ? `${f} ${l1} ${l2}` : `${f} ${l1} ${suffix}`;
    if (!usedNames.has(candidate)) {
      usedNames.add(candidate);
      return candidate;
    }
  }

  const f = BRAZILIAN_FIRST_NAMES[baseHash % BRAZILIAN_FIRST_NAMES.length];
  const l = BRAZILIAN_LAST_NAMES[(baseHash >>> 8) % BRAZILIAN_LAST_NAMES.length];
  const fallback = `${f} ${l} ${SUFFIXES[baseHash % SUFFIXES.length]}`;
  usedNames.add(fallback);
  return fallback;
}

/**
 * Deterministically replaces a legacy placeholder name (e.g. "Atleta fa-2" or "Prof. rnc-st-1")
 * using only the entity id so existing saved careers self-heal on load.
 */
export function repairPlaceholderName(
  currentName: string,
  entityId: string,
  usedNames: Set<string>
): string {
  if (!isPlaceholderPersonName(currentName)) {
    usedNames.add(currentName);
    return currentName;
  }
  let state = hashStringToUint32(`repair:${entityId}`);
  const rng = () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
  return pickUniqueBrazilianName(rng, usedNames, entityId);
}
