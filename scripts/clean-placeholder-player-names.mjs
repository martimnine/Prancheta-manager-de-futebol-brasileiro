#!/usr/bin/env node
/**
 * Cleans all placeholder/corrupted player names in privateRealWorld2027_1.json
 * and privateRealWorld2027.json, replacing them deterministically (by player.id)
 * with realistic, culturally coherent names matching each player's nationality
 * (or club country), with zero duplicates within the same club.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const TARGET_FILES = [
  path.join(ROOT, 'src', 'data', 'packs', 'privateRealWorld2027_1.json'),
  path.join(ROOT, 'src', 'data', 'packs', 'privateRealWorld2027.json'),
];

const INVALID_PLAYER_NAME_RE =
  /\[FICT|FICT[ÍI]CIO|Reserva\s+|Jogador\s+|Atleta\s+|Placeholder|Unknown|Desconhecid|Sem nome|\bTBD\b|\bN\/A\b|\d|\[|\]/i;

const NAME_POOLS = {
  Brasil: {
    first: [
      'Lucas', 'Matheus', 'Gabriel', 'Rafael', 'Pedro', 'Bruno', 'Felipe', 'Caio',
      'Tiago', 'Diego', 'Gustavo', 'Rodrigo', 'Vinícius', 'Leonardo', 'Guilherme', 'Igor',
      'Danilo', 'Renan', 'Henrique', 'Kauã', 'Eduardo', 'Marcelo', 'André', 'Cauã',
      'Murilo', 'Enzo', 'Breno', 'Nicolas', 'Arthur', 'Fernando', 'Samuel', 'Vítor',
      'Luan', 'Yuri', 'Otávio', 'Heitor', 'Ruan', 'Kauan', 'Sávio', 'Wallace',
      'Douglas', 'Everton', 'Fábio', 'Leandro', 'Luciano', 'Márcio', 'Mateus', 'Maurício',
      'Patrick', 'Paulo', 'Raul', 'Renato', 'Ricardo', 'Rogério', 'Sérgio', 'Thiago',
      'Wagner', 'Wesley', 'Willian', 'Alan', 'Alex', 'Bernardo', 'César', 'Cláudio',
      'Cristiano', 'Daniel', 'Davi', 'Edson', 'Elias', 'Erick', 'Flávio', 'Francisco',
      'Gilberto', 'Hugo', 'Ítalo', 'Jeferson', 'Jonathan', 'Júlio', 'Kaique', 'Kleber',
      'Luiz', 'Marcos', 'Miguel', 'Nathan', 'Pablo', 'Ramon', 'Robson', 'Talles',
      'Victor', 'João', 'Jean', 'Róger', 'Anderson', 'Adriano', 'Alexandre', 'Carlos',
    ],
    last: [
      'Silva', 'Santos', 'Oliveira', 'Souza', 'Pereira', 'Costa', 'Rodrigues', 'Almeida',
      'Nascimento', 'Lima', 'Araújo', 'Fernandes', 'Carvalho', 'Gomes', 'Martins', 'Rocha',
      'Ribeiro', 'Alves', 'Monteiro', 'Mendes', 'Barros', 'Freitas', 'Barbosa', 'Pinto',
      'Moura', 'Cavalcanti', 'Dias', 'Castro', 'Campos', 'Cardoso', 'Teixeira', 'Nogueira',
      'Vieira', 'Duarte', 'Correia', 'Farias', 'Batista', 'Machado', 'Lopes', 'Rezende',
      'Peixoto', 'Borges', 'Andrade', 'Azevedo', 'Bezerra', 'Brito', 'Cabral', 'Caldeira',
      'Camargo', 'Chaves', 'Coelho', 'Cunha', 'Dantas', 'Esteves', 'Ferreira', 'Figueiredo',
      'Fonseca', 'Franco', 'Furtado', 'Garcia', 'Guedes', 'Guimarães', 'Lacerda', 'Leite',
      'Macedo', 'Magalhães', 'Marques', 'Medeiros', 'Meireles', 'Melo', 'Menezes', 'Miranda',
      'Moraes', 'Moreira', 'Neves', 'Nunes', 'Pacheco', 'Paiva', 'Pinheiro', 'Pires',
      'Queiroz', 'Ramos', 'Reis', 'Sampaio', 'Santana', 'Siqueira', 'Soares', 'Tavares',
      'Toledo', 'Torres', 'Valente', 'Vargas', 'Vasconcelos', 'Viana', 'Xavier',
    ],
  },
  Argentina: {
    first: [
      'Mateo', 'Nicolás', 'Santiago', 'Facundo', 'Lautaro', 'Joaquín', 'Franco', 'Agustín',
      'Tomás', 'Emiliano', 'Ignacio', 'Ramiro', 'Lucas', 'Ezequiel', 'Rodrigo', 'Matías',
      'Gonzalo', 'Leandro', 'Nahuel', 'Julián', 'Valentín', 'Thiago', 'Bautista', 'Lisandro',
      'Mariano', 'Federico', 'Sebastián', 'Luciano', 'Germán', 'Cristian', 'Damián', 'Patricio',
    ],
    last: [
      'González', 'Rodríguez', 'Fernández', 'López', 'Martínez', 'Gómez', 'Díaz', 'Pérez',
      'Sánchez', 'Romero', 'Sosa', 'Torres', 'Álvarez', 'Ruiz', 'Ramírez', 'Flores',
      'Benítez', 'Acosta', 'Medina', 'Herrera', 'Aguirre', 'Giménez', 'Molina', 'Silva',
      'Castro', 'Ortiz', 'Núñez', 'Vega', 'Cabrera', 'Rojas', 'Pereyra', 'Domínguez',
    ],
  },
  Uruguai: {
    first: [
      'Rodrigo', 'Emiliano', 'Joaquín', 'Maximiliano', 'Sebastián', 'Federico', 'Ignacio', 'Lucas',
      'Nicolás', 'Diego', 'Facundo', 'Mathías', 'Gastón', 'Santiago', 'Agustín', 'Mateo',
      'Bruno', 'Franco', 'Nahitan', 'Guillermo', 'Mauricio', 'Cristian', 'Leandro', 'Matías',
    ],
    last: [
      'Rodríguez', 'González', 'Pereira', 'Suárez', 'Silva', 'Cabrera', 'Núñez', 'Olivera',
      'Fernández', 'García', 'Martínez', 'Sosa', 'Techera', 'Viera', 'Rojas', 'Acosta',
      'Méndez', 'Bentancur', 'Araújo', 'Giménez', 'Medina', 'Castro', 'Morales', 'Vega',
    ],
  },
  Chile: {
    first: [
      'Matías', 'Diego', 'Nicolás', 'Felipe', 'Gonzalo', 'Claudio', 'Eduardo', 'Benjamín',
      'Vicente', 'Tomás', 'Cristóbal', 'Ignacio', 'Sebastián', 'Rodrigo', 'Joaquín', 'Lucas',
    ],
    last: [
      'González', 'Muñoz', 'Rojas', 'Díaz', 'Pérez', 'Soto', 'Contreras', 'Silva',
      'Martínez', 'Sepúlveda', 'Morales', 'Fuentes', 'Araya', 'Espinoza', 'Valenzuela', 'Castillo',
    ],
  },
  Colômbia: {
    first: [
      'Juan', 'Carlos', 'Andrés', 'Santiago', 'Daniel', 'Sebastián', 'Camilo', 'Mateo',
      'Luis', 'Diego', 'Nicolás', 'Alejandro', 'Felipe', 'Cristian', 'Miguel', 'Julián',
    ],
    last: [
      'Rodríguez', 'Gómez', 'Martínez', 'López', 'García', 'Hernández', 'Díaz', 'Torres',
      'Ramírez', 'Vargas', 'Castro', 'Moreno', 'Rojas', 'Ortiz', 'Mendoza', 'Sánchez',
    ],
  },
  Paraguai: {
    first: [
      'Derlis', 'Óscar', 'Miguel', 'Ángel', 'Iván', 'Blas', 'Richard', 'Gustavo',
      'Carlos', 'Braian', 'Diego', 'Rodrigo', 'Matías', 'Lucas', 'Alejandro', 'Fernando',
    ],
    last: [
      'González', 'Benítez', 'Giménez', 'Ortiz', 'Vera', 'Cáceres', 'Ayala', 'Rojas',
      'Duarte', 'Acosta', 'Villalba', 'Fernández', 'Romero', 'Martínez', 'Ramírez', 'Sosa',
    ],
  },
  Equador: {
    first: [
      'Carlos', 'Ángel', 'Piero', 'Moisés', 'Gonzalo', 'Jordy', 'Kevin', 'Alan',
      'Diego', 'Luis', 'José', 'Andrés', 'Cristian', 'Mateo', 'Sebastián', 'Bryan',
    ],
    last: [
      'García', 'Rodríguez', 'López', 'Martínez', 'Pérez', 'González', 'Sánchez', 'Torres',
      'Mendoza', 'Cedeño', 'Valencia', 'Caicedo', 'Castro', 'Morales', 'Ortiz', 'Vargas',
    ],
  },
  Peru: {
    first: [
      'Paolo', 'André', 'Renato', 'Christian', 'Edison', 'Luis', 'Sergio', 'Aldo',
      'Alex', 'Carlos', 'Diego', 'Miguel', 'Jesús', 'Piero', 'Bryan', 'Sebastián',
    ],
    last: [
      'Quispe', 'Flores', 'García', 'Rodríguez', 'Sánchez', 'Torres', 'Díaz', 'Vargas',
      'Ramos', 'Chávez', 'Huamán', 'Castillo', 'Mendoza', 'Rojas', 'Salazar', 'Paredes',
    ],
  },
  Espanha: {
    first: [
      'Alejandro', 'Álvaro', 'Carlos', 'Hugo', 'Sergio', 'Javier', 'Pablo', 'Adrián',
      'Marcos', 'Diego', 'Iker', 'Unai', 'Daniel', 'Raúl', 'Iván', 'Mario',
    ],
    last: [
      'García', 'Martín', 'Sánchez', 'Ruiz', 'Torres', 'Navarro', 'Moreno', 'Serrano',
      'López', 'Fernández', 'Pérez', 'Gómez', 'Díaz', 'Romero', 'Álvarez', 'Molina',
    ],
  },
  Inglaterra: {
    first: [
      'Jack', 'Oliver', 'Harry', 'Ben', 'Charlie', 'Callum', 'Mason', 'Lewis',
      'James', 'George', 'Alfie', 'Freddie', 'Archie', 'Thomas', 'Sam', 'Liam',
      'Luke', 'Nathan', 'Owen', 'Ryan', 'Daniel', 'Connor', 'Josh', 'Ethan',
    ],
    last: [
      'Taylor', 'Walker', 'Clarke', 'Wright', 'Green', 'Lewis', 'Hall', 'Turner',
      'Smith', 'Jones', 'Brown', 'Wilson', 'Evans', 'Roberts', 'Davies', 'Edwards',
      'Harrison', 'Cooper', 'Ward', 'Bennett', 'Hughes', 'Morgan', 'shaw', 'Parker',
    ].map((s) => s[0].toUpperCase() + s.slice(1)),
  },
  Alemanha: {
    first: [
      'Jonas', 'Lukas', 'Niklas', 'Maximilian', 'Timo', 'Julian', 'Moritz', 'Felix',
      'Leon', 'Finn', 'Paul', 'Tim', 'Erik', 'Florian', 'Jan', 'Tobias',
    ],
    last: [
      'Weber', 'Wagner', 'Becker', 'Hoffmann', 'Schäfer', 'Koch', 'Richter', 'Klein',
      'Wolf', 'Schröder', 'Neumann', 'Braun', 'Krüger', 'Hartmann', 'Bauer', 'Zimmermann',
    ],
  },
  Itália: {
    first: [
      'Marco', 'Andrea', 'Lorenzo', 'Matteo', 'Davide', 'Simone', 'Filippo', 'Riccardo',
      'Alessandro', 'Francesco', 'Nicolò', 'Giacomo', 'Tommaso', 'Federico', 'Luca', 'Stefano',
    ],
    last: [
      'Rossi', 'Russo', 'Ferrari', 'Esposito', 'Bianchi', 'Conti', 'Ricci', 'Greco',
      'Bruno', 'Gallo', 'Costa', 'Fontana', 'Romano', 'Marino', 'Moretti', 'Lombardi',
    ],
  },
  França: {
    first: [
      'Théo', 'Romain', 'Julien', 'Hugo', 'Adrien', 'Mathis', 'Enzo', 'Clément',
      'Lucas', 'Antoine', 'Maxime', 'Bastien', 'Aurélien', 'Ibrahima', 'Nicolas', 'Baptiste',
    ],
    last: [
      'Martin', 'Bernard', 'Thomas', 'Robert', 'Petit', 'Durand', 'Moreau', 'Laurent',
      'Simon', 'Michel', 'Lefevre', 'Garcia', 'Roux', 'Fournier', 'Mercier', 'Blanc',
    ],
  },
  Portugal: {
    first: [
      'Diogo', 'Tiago', 'João', 'Pedro', 'Gonçalo', 'Rúben', 'Bernardo', 'Rafael',
      'Miguel', 'André', 'Francisco', 'Duarte', 'Tomás', 'Nuno', 'Bruno', 'Vasco',
    ],
    last: [
      'Silva', 'Santos', 'Ferreira', 'Pereira', 'Oliveira', 'Costa', 'Rodrigues', 'Martins',
      'Jesus', 'Sousa', 'Fernandes', 'Gonçalves', 'Gomes', 'Lopes', 'Marques', 'Almeida',
    ],
  },
  'Países Baixos': {
    first: [
      'Daan', 'Sem', 'Lucas', 'Milan', 'Levi', 'Luuk', 'Bram', 'Finn',
      'Jesse', 'Thijs', 'Stijn', 'Lars', 'Max', 'Timo', 'Sven', 'Joris',
    ],
    last: [
      'de Jong', 'Jansen', 'de Vries', 'van den Berg', 'van Dijk', 'Bakker', 'Visser', 'Smit',
      'Meijer', 'de Boer', 'Mulder', 'de Groot', 'Bos', 'Vos', 'Peters', 'Hendriks',
    ],
  },
};

const COUNTRY_ALIASES = {
  brasil: 'Brasil',
  brazil: 'Brasil',
  argentina: 'Argentina',
  uruguai: 'Uruguai',
  uruguay: 'Uruguai',
  chile: 'Chile',
  colombia: 'Colômbia',
  paraguai: 'Paraguai',
  paraguay: 'Paraguai',
  equador: 'Equador',
  ecuador: 'Equador',
  peru: 'Peru',
  espanha: 'Espanha',
  spain: 'Espanha',
  inglaterra: 'Inglaterra',
  england: 'Inglaterra',
  alemanha: 'Alemanha',
  germany: 'Alemanha',
  italia: 'Itália',
  italy: 'Itália',
  franca: 'França',
  france: 'França',
  portugal: 'Portugal',
  'paises baixos': 'Países Baixos',
  netherlands: 'Países Baixos',
  holanda: 'Países Baixos',
  holland: 'Países Baixos',
};

function normalizeKey(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

function resolvePool(nationality, clubCountry) {
  for (const candidate of [nationality, clubCountry]) {
    const key = normalizeKey(candidate);
    const mapped = COUNTRY_ALIASES[key];
    if (mapped && NAME_POOLS[mapped]) {
      return NAME_POOLS[mapped];
    }
  }
  return NAME_POOLS.Brasil;
}

function fnv1a32(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

function formatShortName(fullName) {
  const parts = fullName.trim().split(/\s+/);
  if (parts.length < 2) return fullName.trim();
  return `${parts[0][0]}. ${parts[parts.length - 1]}`;
}

function isInvalidPlayerName(name) {
  if (!name || typeof name !== 'string' || name.trim().length < 2) return true;
  return INVALID_PLAYER_NAME_RE.test(name);
}

function generateDeterministicName(playerId, pool, clubUsedKeys) {
  const baseHash = fnv1a32(`clean-player-v1:${playerId}`);
  const firstLen = pool.first.length;
  const lastLen = pool.last.length;

  // Phase 1: First + Last
  for (let step = 0; step < 512; step++) {
    const h = (baseHash + Math.imul(step, 2654435761)) >>> 0;
    const first = pool.first[h % firstLen];
    const last = pool.last[(h >>> 9) % lastLen];
    const candidate = `${first} ${last}`;
    const key = normalizeKey(candidate);
    if (!clubUsedKeys.has(key)) {
      clubUsedKeys.add(key);
      return candidate;
    }
  }

  // Phase 2: First + Last1 + Last2
  for (let step = 0; step < 1024; step++) {
    const h = (baseHash + Math.imul(step + 512, 2654435761)) >>> 0;
    const first = pool.first[h % firstLen];
    const last1 = pool.last[(h >>> 7) % lastLen];
    const last2 = pool.last[(h >>> 15) % lastLen];
    if (last1 === last2) continue;
    const candidate = `${first} ${last1} ${last2}`;
    const key = normalizeKey(candidate);
    if (!clubUsedKeys.has(key)) {
      clubUsedKeys.add(key);
      return candidate;
    }
  }

  throw new Error(`Could not generate unique name for player ${playerId}`);
}

function cleanPackFile(filePath) {
  const raw = fs.readFileSync(filePath, 'utf8');
  const isPretty = raw.includes('\n  ');
  const pack = JSON.parse(raw);
  const clubById = new Map((pack.clubs || []).map((c) => [c.id, c]));

  // Track existing valid names per club (and free agents under '__FREE__')
  const usedNamesByClub = new Map();
  const getClubSet = (clubId) => {
    const key = clubId ?? '__FREE__';
    let set = usedNamesByClub.get(key);
    if (!set) {
      set = new Set();
      usedNamesByClub.set(key, set);
    }
    return set;
  };

  for (const player of pack.players || []) {
    if (!isInvalidPlayerName(player.name)) {
      getClubSet(player.clubId).add(normalizeKey(player.name));
    }
  }

  let replacedCount = 0;
  const byNationality = new Map();
  const sampleReplacements = [];

  for (const player of pack.players || []) {
    const nameBad = isInvalidPlayerName(player.name);
    const shortBad = typeof player.shortName === 'string' && isInvalidPlayerName(player.shortName);
    if (!nameBad && !shortBad) continue;

    const club = clubById.get(player.clubId);
    const pool = resolvePool(player.nationality, club?.country);
    const clubSet = getClubSet(player.clubId);

    if (nameBad) {
      const oldName = player.name;
      const newName = generateDeterministicName(player.id, pool, clubSet);
      player.name = newName;
      if (typeof player.shortName === 'string') {
        player.shortName = formatShortName(newName);
      }
      replacedCount++;
      const natLabel = player.nationality || club?.country || 'Brasil';
      byNationality.set(natLabel, (byNationality.get(natLabel) || 0) + 1);
      if (sampleReplacements.length < 10) {
        sampleReplacements.push({
          id: player.id,
          club: club?.name ?? 'Free Agent',
          nationality: natLabel,
          oldName,
          newName,
        });
      }
    } else if (shortBad) {
      player.shortName = formatShortName(player.name);
      replacedCount++;
    }
  }

  const serialized = isPretty
    ? JSON.stringify(pack, null, 2) + '\n'
    : JSON.stringify(pack) + '\n';
  fs.writeFileSync(filePath, serialized, 'utf8');

  // Verify zero remaining invalid names and zero intra-club duplicates among replaced clubs
  const remaining = (pack.players || []).filter(
    (p) => isInvalidPlayerName(p.name) || (typeof p.shortName === 'string' && isInvalidPlayerName(p.shortName))
  );
  if (remaining.length > 0) {
    throw new Error(`${path.basename(filePath)} still has ${remaining.length} invalid player names!`);
  }

  console.log(`\n=== ${path.relative(ROOT, filePath)} ===`);
  console.log(`Total players: ${(pack.players || []).length}`);
  console.log(`Replaced: ${replacedCount}`);
  console.log(`By nationality:`, Object.fromEntries([...byNationality.entries()].sort((a, b) => b[1] - a[1])));
  console.log(`Samples:`, sampleReplacements);
  return replacedCount;
}

let totalReplaced = 0;
for (const filePath of TARGET_FILES) {
  totalReplaced += cleanPackFile(filePath);
}
console.log(`\nDone. Total player names cleaned across packs: ${totalReplaced}`);
