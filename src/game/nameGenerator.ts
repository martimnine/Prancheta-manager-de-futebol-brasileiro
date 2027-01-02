// Pure deterministic football name generator (zero placeholder fallbacks)
import type { PlayerPosition } from './types';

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

const PLACEHOLDER_NAME_RE =
  /^(?:Atleta|Prof\.)\s+[a-z0-9_-]+$|\[FICT|\bFICT[ÍI]C|Reserva\s+(?:GK|CB|LB|RB|DM|CM|AM|LW|RW|ST)\s*\d+[a-z]?|\b(?:Placeholder|Unknown|Desconhecid[oa]?|Sem nome|TBD|N\/A)\b|\[|\]/i;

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

export interface PlayerNameFlavor {
  country?: string;
  state?: string;
  city?: string;
  position?: PlayerPosition;
  youth?: boolean;
}

type BrazilRegion = 'norte' | 'nordeste' | 'centro-oeste' | 'sudeste' | 'sul';

const STATE_REGION: Record<string, BrazilRegion> = {
  AC: 'norte', AP: 'norte', AM: 'norte', PA: 'norte', RO: 'norte', RR: 'norte', TO: 'norte',
  AL: 'nordeste', BA: 'nordeste', CE: 'nordeste', MA: 'nordeste', PB: 'nordeste',
  PE: 'nordeste', PI: 'nordeste', RN: 'nordeste', SE: 'nordeste',
  DF: 'centro-oeste', GO: 'centro-oeste', MT: 'centro-oeste', MS: 'centro-oeste',
  ES: 'sudeste', MG: 'sudeste', RJ: 'sudeste', SP: 'sudeste',
  PR: 'sul', RS: 'sul', SC: 'sul',
};

const REGIONAL_FIRST_NAMES: Record<BrazilRegion, readonly string[]> = {
  norte: ['Davi', 'Ruan', 'Kauan', 'Yuri', 'Cauã', 'Samuel', 'João', 'Lucas', 'Gabriel', 'Railson'],
  nordeste: ['Caio', 'Yuri', 'Igor', 'Wallace', 'Jeferson', 'Davi', 'Ramon', 'César', 'Gilberto', 'Edson'],
  'centro-oeste': ['Gustavo', 'Henrique', 'Murilo', 'Luan', 'Renan', 'Felipe', 'Bruno', 'Diego', 'Thiago', 'Otávio'],
  sudeste: ['Lucas', 'Matheus', 'Gabriel', 'Pedro', 'Vinícius', 'João', 'Enzo', 'Arthur', 'Bernardo', 'Miguel'],
  sul: ['Eduardo', 'Gustavo', 'Leonardo', 'Vítor', 'Henrique', 'Felipe', 'Mateus', 'André', 'Bernardo', 'Daniel'],
};

const REGIONAL_LAST_NAMES: Record<BrazilRegion, readonly string[]> = {
  norte: ['Souza', 'Almeida', 'Costa', 'Barbosa', 'Nascimento', 'Ribeiro', 'Freitas', 'Cardoso', 'Pinto', 'Farias'],
  nordeste: ['Cavalcanti', 'Bezerra', 'Dantas', 'Sampaio', 'Queiroz', 'Paiva', 'Brito', 'Macedo', 'Araújo', 'Santana'],
  'centro-oeste': ['Campos', 'Peixoto', 'Rezende', 'Bueno', 'Pacheco', 'Borges', 'Lacerda', 'Tavares', 'Moura', 'Neves'],
  sudeste: ['Silva', 'Santos', 'Oliveira', 'Ferreira', 'Almeida', 'Rodrigues', 'Carvalho', 'Gomes', 'Martins', 'Rocha'],
  sul: ['Klein', 'Müller', 'Schneider', 'Hoffmann', 'Bergmann', 'Weber', 'Becker', 'Bianchi', 'Fontoura', 'Hoffmeister'],
};

const POSITION_FIRST_NAMES: Record<PlayerPosition, readonly string[]> = {
  GK: ['Weverton', 'Cássio', 'Fábio', 'Danrlei', 'Jean', 'Victor', 'Marcos', 'Róger', 'Diego', 'Marcelo'],
  CB: ['Gustavo', 'Murilo', 'Léo', 'Rafael', 'Gilberto', 'Henrique', 'Eduardo', 'Lucas', 'Daniel', 'Bruno'],
  LB: ['Alex', 'Renan', 'Guilherme', 'Matheus', 'Nicolas', 'Caio', 'Patrick', 'Danilo', 'Felipe', 'Leandro'],
  RB: ['Daniel', 'Wesley', 'Raul', 'Jean', 'Marcos', 'Vítor', 'Samuel', 'Ramon', 'Cláudio', 'Jonathan'],
  DM: ['Fernando', 'Willian', 'Thiago', 'Rodrigo', 'Otávio', 'Breno', 'Ralf', 'Jair', 'Elias', 'Edson'],
  CM: ['Danilo', 'Paulo', 'Renato', 'Everton', 'Talles', 'André', 'Maurício', 'Lucas', 'Márcio', 'Ricardo'],
  AM: ['Everton', 'Gustavo', 'Paulo', 'Matheus', 'Diego', 'Philippe', 'Alan', 'Bernardo', 'Ítalo', 'Nathan'],
  LW: ['Vinícius', 'Cauã', 'Ruan', 'Yuri', 'Sávio', 'Everton', 'Wesley', 'Willian', 'Luan', 'Patrick'],
  RW: ['Luiz', 'Talles', 'Arthur', 'Marcos', 'Eduardo', 'Ramon', 'Robson', 'Alan', 'Nathan', 'Pablo'],
  ST: ['Pedro', 'Yuri', 'Gabriel', 'Luciano', 'Ricardo', 'Kleber', 'Ciro', 'Alberto', 'Roberto', 'Sandro'],
};

const YOUTH_FIRST_NAMES = [
  'Enzo', 'Cauã', 'Davi', 'Kauan', 'Heitor', 'Miguel', 'Arthur', 'Ruan', 'Yuri', 'Nicolas',
  'Breno', 'Kaique', 'Bernardo', 'Samuel', 'João', 'Pedro', 'Murilo', 'Luan', 'Vítor', 'Caleb',
] as const;

const COUNTRY_FIRST_NAMES: Record<string, readonly string[]> = {
  Argentina: ['Facundo', 'Nicolás', 'Tomás', 'Matías', 'Santiago', 'Agustín', 'Ezequiel', 'Gonzalo', 'Leandro', 'Nahuel', 'Franco', 'Julián', 'Valentín', 'Ramiro', 'Lautaro', 'Thiago'],
  Uruguai: ['Rodrigo', 'Emiliano', 'Joaquín', 'Maximiliano', 'Sebastián', 'Federico', 'Ignacio', 'Lucas', 'Nicolás', 'Diego', 'Facundo', 'Mathías', 'Brian', 'Gastón'],
  Paraguai: ['Derlis', 'Óscar', 'Miguel', 'Ángel', 'Júnior', 'Iván', 'Blas', 'Richard', 'Alcides', 'Gustavo', 'Carlos', 'Braian'],
  Chile: ['Matías', 'Diego', 'Nicolás', 'Felipe', 'Gonzalo', 'Claudio', 'Eduardo', 'Benjamín', 'Vicente', 'Tomás', 'Cristóbal', 'Ignacio'],
  Colômbia: ['Juan', 'Carlos', 'Andrés', 'Santiago', 'Daniel', 'Sebastián', 'Camilo', 'Jhon', 'Yerry', 'Davinson', 'Luis', 'Mateo'],
  Equador: ['Carlos', 'Enner', 'Ángel', 'Piero', 'Moisés', 'Gonzalo', 'Jhegson', 'Pervis', 'Romario', 'Jordy', 'Kevin', 'Alan'],
  Peru: ['Paolo', 'André', 'Renato', 'Christian', 'Edison', 'Yoshimar', 'Luis', 'Sergio', 'Gianluca', 'Wilder', 'Aldo', 'Alex'],
  Espanha: ['Alejandro', 'Álvaro', 'Carlos', 'Hugo', 'Sergio', 'Javier', 'Pablo', 'Adrián', 'Marcos', 'Diego', 'Iker', 'Unai', 'Daniel', 'Raúl', 'Iván', 'Mario'],
  Inglaterra: ['Jack', 'Oliver', 'Harry', 'Ben', 'Charlie', 'Callum', 'Mason', 'Lewis', 'James', 'George', 'Alfie', 'Freddie', 'Archie', 'Thomas'],
  Alemanha: ['Jonas', 'Lukas', 'Niklas', 'Maximilian', 'Timo', 'Julian', 'Moritz', 'Felix', 'Leon', 'Finn', 'Paul', 'Tim', 'Erik', 'Jonas'],
  França: ['Théo', 'Romain', 'Julien', 'Hugo', 'Adrien', 'Mathis', 'Enzo', 'Clément', 'Lucas', 'Antoine', 'Maxime', 'Bastien', 'Aurélien', 'Ibrahima'],
  Itália: ['Marco', 'Andrea', 'Lorenzo', 'Matteo', 'Davide', 'Simone', 'Filippo', 'Riccardo', 'Alessandro', 'Francesco', 'Nicolò', 'Giacomo', 'Tommaso', 'Federico'],
  Portugal: ['Diogo', 'Tiago', 'João', 'Pedro', 'Gonçalo', 'Rúben', 'Bernardo', 'Rafael', 'Miguel', 'André', 'Francisco', 'Duarte', 'Tomás', 'Nuno'],
  'Países Baixos': ['Daan', 'Sem', 'Lucas', 'Milan', 'Levi', 'Luuk', 'Bram', 'Finn', 'Jesse', 'Thijs', 'Stijn', 'Lars', 'Max', 'Sven'],
};

const COUNTRY_LAST_NAMES: Record<string, readonly string[]> = {
  Argentina: ['Gómez', 'Fernández', 'Martínez', 'López', 'Romero', 'Sosa', 'Acosta', 'Benítez', 'Medina', 'Herrera', 'Díaz', 'Álvarez', 'Ruiz', 'Torres', 'Castro', 'Pereyra'],
  Uruguai: ['Rodríguez', 'González', 'Pereira', 'Suárez', 'Silva', 'Cabrera', 'Núñez', 'Olivera', 'Fernández', 'García', 'Martínez', 'Sosa', 'Techera', 'Viera'],
  Paraguai: ['González', 'Benítez', 'Giménez', 'Ortiz', 'Vera', 'Cáceres', 'Ayala', 'Rojas', 'Duarte', 'Acosta', 'Villalba', 'Fernández'],
  Chile: ['González', 'Muñoz', 'Rojas', 'Díaz', 'Pérez', 'Soto', 'Contreras', 'Silva', 'Martínez', 'Sepúlveda', 'Morales', 'Fuentes'],
  Colômbia: ['Rodríguez', 'Gómez', 'Martínez', 'López', 'García', 'Hernández', 'Díaz', 'Torres', 'Ramírez', 'Vargas', 'Castro', 'Moreno'],
  Equador: ['García', 'Rodríguez', 'López', 'Martínez', 'Pérez', 'González', 'Sánchez', 'Torres', 'Mendoza', 'Cedeño', 'Valencia', 'Caicedo'],
  Peru: ['Quispe', 'Flores', 'García', 'Rodríguez', 'Sánchez', 'Torres', 'Díaz', 'Vargas', 'Ramos', 'Chávez', 'Huamán', 'Castillo'],
  Espanha: ['García', 'Martín', 'Sánchez', 'Ruiz', 'Torres', 'Navarro', 'Moreno', 'Serrano', 'López', 'Fernández', 'Pérez', 'Gómez', 'Díaz', 'Romero'],
  Inglaterra: ['Taylor', 'Walker', 'Clarke', 'Wright', 'Green', 'Lewis', 'Hall', 'Turner', 'Smith', 'Jones', 'Brown', 'Wilson', 'Evans', 'Roberts'],
  Alemanha: ['Weber', 'Wagner', 'Becker', 'Hoffmann', 'Schäfer', 'Koch', 'Richter', 'Klein', 'Wolf', 'Schröder', 'Neumann', 'Braun', 'Krüger', 'Hartmann'],
  França: ['Martin', 'Bernard', 'Thomas', 'Robert', 'Petit', 'Durand', 'Moreau', 'Laurent', 'Simon', 'Michel', 'Lefevre', 'Garcia', 'Roux', 'Fournier'],
  Itália: ['Rossi', 'Russo', 'Ferrari', 'Esposito', 'Bianchi', 'Conti', 'Ricci', 'Greco', 'Bruno', 'Gallo', 'Costa', 'Fontana', 'Romano', 'Marino'],
  Portugal: ['Silva', 'Santos', 'Ferreira', 'Pereira', 'Oliveira', 'Costa', 'Rodrigues', 'Martins', 'Sousa', 'Fernandes', 'Gonçalves', 'Gomes', 'Lopes', 'Almeida'],
  'Países Baixos': ['de Jong', 'Jansen', 'de Vries', 'van Dijk', 'Bakker', 'Visser', 'Smit', 'Meijer', 'de Boer', 'Mulder', 'de Groot', 'Bos', 'Vos', 'Hendriks'],
};

function normalizeCountry(country?: string): string {
  if (!country) return 'Brasil';
  const trimmed = country.trim();
  if (COUNTRY_FIRST_NAMES[trimmed]) return trimmed;
  const aliases: Record<string, string> = {
    Brasil: 'Brasil',
    Brazil: 'Brasil',
    Argentina: 'Argentina',
    Uruguay: 'Uruguai',
    Uruguai: 'Uruguai',
    Paraguay: 'Paraguai',
    Paraguai: 'Paraguai',
    Chile: 'Chile',
    Colombia: 'Colômbia',
    Colômbia: 'Colômbia',
    Ecuador: 'Equador',
    Equador: 'Equador',
    Peru: 'Peru',
    Spain: 'Espanha',
    Espanha: 'Espanha',
    England: 'Inglaterra',
    Inglaterra: 'Inglaterra',
    Germany: 'Alemanha',
    Alemanha: 'Alemanha',
    France: 'França',
    França: 'França',
    Italy: 'Itália',
    Itália: 'Itália',
    Portugal: 'Portugal',
    Netherlands: 'Países Baixos',
    Holland: 'Países Baixos',
    Holanda: 'Países Baixos',
    'Países Baixos': 'Países Baixos',
  };
  return aliases[trimmed] ?? 'Brasil';
}

function pickFromPool(rng: () => number, preferred: readonly string[] | undefined, fallback: readonly string[], bias = 0.58): string {
  if (preferred && preferred.length > 0 && rng() < bias) {
    return preferred[Math.floor(rng() * preferred.length)];
  }
  return fallback[Math.floor(rng() * fallback.length)];
}

function resolveNamePools(flavor?: PlayerNameFlavor): { first: readonly string[]; last: readonly string[]; preferredFirst?: readonly string[]; preferredLast?: readonly string[] } {
  const country = normalizeCountry(flavor?.country);
  if (country !== 'Brasil') {
    const first = COUNTRY_FIRST_NAMES[country] ?? BRAZILIAN_FIRST_NAMES;
    const last = COUNTRY_LAST_NAMES[country] ?? BRAZILIAN_LAST_NAMES;
    const preferredFirst = flavor?.youth
      ? first
      : flavor?.position
        ? first
        : undefined;
    return { first, last, preferredFirst };
  }

  const region = flavor?.state ? STATE_REGION[flavor.state.toUpperCase()] : undefined;
  const preferredFirst = flavor?.youth
    ? YOUTH_FIRST_NAMES
    : flavor?.position
      ? POSITION_FIRST_NAMES[flavor.position]
      : region
        ? REGIONAL_FIRST_NAMES[region]
        : undefined;
  const preferredLast = region ? REGIONAL_LAST_NAMES[region] : undefined;
  return {
    first: BRAZILIAN_FIRST_NAMES,
    last: BRAZILIAN_LAST_NAMES,
    preferredFirst,
    preferredLast,
  };
}

export function catalogNameKey(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

const usedNameKeyCache = new WeakMap<Set<string>, { size: number; keys: Set<string> }>();

function usedNameKeys(usedNames: Set<string>): Set<string> {
  const cached = usedNameKeyCache.get(usedNames);
  if (cached && cached.size === usedNames.size) return cached.keys;
  const keys = new Set<string>();
  for (const existing of usedNames) keys.add(catalogNameKey(existing));
  usedNameKeyCache.set(usedNames, { size: usedNames.size, keys });
  return keys;
}

function isNameTaken(usedNames: Set<string>, candidate: string): boolean {
  return usedNames.has(candidate) || usedNameKeys(usedNames).has(catalogNameKey(candidate));
}

function tryAcceptName(usedNames: Set<string>, candidate: string): string | null {
  if (!candidate || isNameTaken(usedNames, candidate)) return null;
  usedNames.add(candidate);
  usedNameKeys(usedNames).add(catalogNameKey(candidate));
  const cached = usedNameKeyCache.get(usedNames);
  if (cached) cached.size = usedNames.size;
  return candidate;
}

/**
 * Generates a unique, realistic Brazilian name deterministically.
 * Never returns placeholder labels like "Atleta fa-2" or "Prof. club-st-1".
 * Optional flavor biases names toward a club region, country, age group and position.
 */
export function pickUniqueBrazilianName(
  rng: () => number,
  usedNames: Set<string>,
  seedKey: string,
  flavor?: PlayerNameFlavor
): string {
  return pickUniqueClubPlayerName(rng, usedNames, seedKey, flavor);
}

export function pickUniqueClubPlayerName(
  rng: () => number,
  usedNames: Set<string>,
  seedKey: string,
  flavor?: PlayerNameFlavor
): string {
  const pools = resolveNamePools(flavor);

  // 1) Standard First + Last
  for (let attempt = 0; attempt < 48; attempt++) {
    const f = pickFromPool(rng, pools.preferredFirst, pools.first);
    const l = pickFromPool(rng, pools.preferredLast, pools.last, 0.5);
    const accepted = tryAcceptName(usedNames, `${f} ${l}`);
    if (accepted) return accepted;
  }

  // 2) Compound surname First + Last1 + Last2
  for (let attempt = 0; attempt < 64; attempt++) {
    const f = pickFromPool(rng, pools.preferredFirst, pools.first, 0.4);
    const l1 = pickFromPool(rng, pools.preferredLast, pools.last, 0.4);
    const l2 = pools.last[Math.floor(rng() * pools.last.length)];
    if (l1 === l2) continue;
    const accepted = tryAcceptName(usedNames, `${f} ${l1} ${l2}`);
    if (accepted) return accepted;
  }

  // 3) Deterministic hash-indexed sweep (guaranteed non-placeholder)
  const baseHash = hashStringToUint32(seedKey);
  for (let step = 0; step < 500; step++) {
    const h = (baseHash + step * 2654435761) >>> 0;
    const f = pools.first[h % pools.first.length];
    const l1 = pools.last[(h >>> 7) % pools.last.length];
    const l2 = pools.last[(h >>> 14) % pools.last.length];
    const suffix = SUFFIXES[step % SUFFIXES.length];
    const candidate = l1 !== l2 ? `${f} ${l1} ${l2}` : `${f} ${l1} ${suffix}`;
    const accepted = tryAcceptName(usedNames, candidate);
    if (accepted) return accepted;
  }

  const f = pools.first[baseHash % pools.first.length];
  const l = pools.last[(baseHash >>> 8) % pools.last.length];
  for (let n = 0; n < 40; n++) {
    const suffix = n === 0 ? SUFFIXES[baseHash % SUFFIXES.length] : `${SUFFIXES[n % SUFFIXES.length]} ${n + 2}`;
    const accepted = tryAcceptName(usedNames, `${f} ${l} ${suffix}`);
    if (accepted) return accepted;
  }
  for (let n = 0; n < 80; n++) {
    const unique = `${f} ${l} ${seedKey.replace(/[^a-zA-Z0-9]+/g, ' ').trim() || 'Reserva'} ${n + 2}`;
    const accepted = tryAcceptName(usedNames, unique);
    if (accepted) return accepted;
  }
  for (let n = 0; n < 200; n++) {
    const unique = n === 0 ? `${f} ${l} ${baseHash}` : `${f} ${l} ${baseHash} ${n + 1}`;
    const accepted = tryAcceptName(usedNames, unique);
    if (accepted) return accepted;
  }
  throw new Error(`Não foi possível gerar um nome único sem colidir para ${seedKey}`);
}

/**
 * Deterministically replaces a legacy placeholder name (e.g. "Atleta fa-2", "Prof. rnc-st-1",
 * "[FICTÍCIO] Reserva CM 04", or "[FICTÍCIINHO] Reserva CB 01a")
 * using only the entity id so existing saved careers self-heal on load.
 */
export function repairPlaceholderName(
  currentName: string,
  entityId: string,
  usedNames: Set<string>,
  flavor?: PlayerNameFlavor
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
  return pickUniqueClubPlayerName(rng, usedNames, entityId, flavor);
}
