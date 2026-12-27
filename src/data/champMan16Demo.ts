import JSZip from 'jszip';
import { getSqlJs } from '../utils/sqliteEditor';

export async function buildChampMan16DemoApkBytes(
  locateFile?: (file: string) => string
): Promise<Uint8Array> {
  const SQL = await getSqlJs(locateFile);
  const db = new SQL.Database();

  db.run(`
    CREATE TABLE leagues (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      country TEXT NOT NULL,
      season_label TEXT NOT NULL,
      tier INTEGER NOT NULL
    );

    CREATE TABLE clubs (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      league_id INTEGER NOT NULL,
      budget_eur INTEGER NOT NULL,
      reputation INTEGER NOT NULL
    );

    CREATE TABLE players (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      club_id INTEGER NOT NULL,
      position TEXT NOT NULL,
      nationality TEXT NOT NULL,
      age INTEGER NOT NULL,
      birth_year INTEGER NOT NULL,
      overall INTEGER NOT NULL,
      potential INTEGER NOT NULL,
      contract_end INTEGER NOT NULL,
      value_eur INTEGER NOT NULL
    );

    CREATE TABLE game_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    INSERT INTO leagues (id, name, country, season_label, tier) VALUES
      (1, 'Premier League', 'Inglaterra', '2015/16', 1),
      (2, 'La Liga', 'Espanha', '2015/16', 1),
      (3, 'Brasileirão Série A', 'Brasil', '2016', 1),
      (4, 'Serie A', 'Itália', '2015/16', 1);

    INSERT INTO clubs (id, name, league_id, budget_eur, reputation) VALUES
      (101, 'Arsenal', 1, 58000000, 84),
      (102, 'Leicester City', 1, 24000000, 77),
      (103, 'Manchester City', 1, 95000000, 86),
      (201, 'FC Barcelona', 2, 88000000, 92),
      (202, 'Real Madrid', 2, 110000000, 93),
      (301, 'Corinthians', 3, 12000000, 76),
      (302, 'Palmeiras', 3, 14500000, 75),
      (303, 'Flamengo', 3, 13000000, 76),
      (401, 'Juventus', 4, 62000000, 87);

    INSERT INTO players (id, name, club_id, position, nationality, age, birth_year, overall, potential, contract_end, value_eur) VALUES
      (1, 'Mesut Özil', 101, 'AMC', 'Alemanha', 27, 1988, 86, 87, 2018, 42000000),
      (2, 'Alexis Sánchez', 101, 'AML', 'Chile', 27, 1988, 86, 87, 2018, 45000000),
      (3, 'Jamie Vardy', 102, 'ST', 'Inglaterra', 29, 1987, 81, 82, 2019, 19000000),
      (4, 'Riyad Mahrez', 102, 'AMR', 'Argélia', 25, 1991, 82, 86, 2019, 24000000),
      (5, 'Sergio Agüero', 103, 'ST', 'Argentina', 27, 1988, 88, 89, 2019, 58000000),
      (6, 'Kevin De Bruyne', 103, 'AMC', 'Bélgica', 24, 1991, 86, 90, 2021, 52000000),
      (7, 'Lionel Messi', 201, 'AMR', 'Argentina', 28, 1987, 94, 94, 2018, 112000000),
      (8, 'Neymar Jr', 201, 'AML', 'Brasil', 24, 1992, 90, 94, 2018, 85000000),
      (9, 'Cristiano Ronaldo', 202, 'AML', 'Portugal', 31, 1985, 93, 93, 2018, 95000000),
      (10, 'Luka Modrić', 202, 'MC', 'Croácia', 30, 1985, 87, 87, 2018, 46000000),
      (11, 'Cássio', 301, 'GK', 'Brasil', 28, 1987, 77, 78, 2018, 4500000),
      (12, 'Renato Augusto', 301, 'MC', 'Brasil', 28, 1988, 79, 80, 2017, 6800000),
      (13, 'Gabriel Jesus', 302, 'ST', 'Brasil', 19, 1997, 74, 87, 2019, 7200000),
      (14, 'Dudu', 302, 'AMR', 'Brasil', 24, 1992, 76, 80, 2019, 5500000),
      (15, 'Paolo Guerrero', 303, 'ST', 'Peru', 32, 1984, 77, 77, 2018, 4900000),
      (16, 'Paul Pogba', 401, 'MC', 'França', 23, 1993, 86, 92, 2019, 64000000);

    INSERT INTO game_settings (key, value) VALUES
      ('season_label', '2015/16'),
      ('start_year', '2016'),
      ('database_version', 'CM16_1516_R2');
  `);

  const dbBytes = db.export();
  db.close();

  const zip = new JSZip();
  zip.file(
    'AndroidManifest.xml',
    `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android"
  package="com.squareenix.champman16"
  android:versionCode="1604"
  android:versionName="1.6.4">
  <uses-sdk android:minSdkVersion="15" android:targetSdkVersion="23" />
  <uses-permission android:name="android.permission.INTERNET" />
  <uses-permission android:name="android.permission.WRITE_EXTERNAL_STORAGE" />
  <application>
    <activity android:name="com.squareenix.champman16.MainActivity">
      <intent-filter>
        <action android:name="android.intent.action.MAIN" />
      </intent-filter>
    </activity>
  </application>
</manifest>`
  );

  // Synthetic ELF32 so compatibility mode also analyzes it accurately
  const elf = new Uint8Array(128);
  elf.set([0x7f, 0x45, 0x4c, 0x46, 1, 1], 0);
  const ev = new DataView(elf.buffer);
  ev.setUint16(18, 0x28, true);
  ev.setUint32(28, 52, true);
  ev.setUint16(42, 32, true);
  ev.setUint16(44, 1, true);
  ev.setUint32(52, 1, true);
  ev.setUint32(52 + 28, 4096, true);
  zip.file('lib/armeabi-v7a/libchampman.so', elf);
  zip.file('classes.dex', new TextEncoder().encode('dex\n035\0...Landroid/support/v4/app/Fragment;'));
  zip.file('META-INF/CERT.RSA', new Uint8Array([0x30, 0x82]));

  // Editable squad data inside assets/
  zip.file('assets/database/champman16_squads.db', dbBytes);
  zip.file(
    'assets/config/season_2016.json',
    JSON.stringify(
      {
        competitions: [
          { id: 1, name: 'Premier League', season: 2016, teams: 20 },
          { id: 2, name: 'La Liga', season: 2016, teams: 20 },
          { id: 3, name: 'Brasileirão Série A', season: 2016, teams: 20 },
        ],
      },
      null,
      2
    )
  );

  return zip.generateAsync({ type: 'uint8array' });
}
