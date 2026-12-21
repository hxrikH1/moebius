// Calendar tools for the möbius assistant. All strict: the model's input always matches the schema.
// The function never executes these; the app renders preview cards and saves only after a tap.
import type Anthropic from "npm:@anthropic-ai/sdk@1.23.0";

const CATEGORY = { type: "string", enum: ["pflicht", "sport", "privat"] } as const;
const DATE = { type: "string", description: "Datum als JJJJ-MM-TT" } as const;
const TIME = { type: "string", description: "Uhrzeit als HH:MM, 24 Stunden" } as const;

export const TOOLS: Anthropic.Tool[] = [
  {
    name: "termin_anlegen",
    description: "Legt einen neuen Termin an (einmalig oder jede Woche). Nur wenn die Person das klar will.",
    strict: true,
    input_schema: {
      type: "object",
      additionalProperties: false,
      required: ["titel", "datum", "von", "bis", "wiederholung", "bis_datum", "kategorie", "inhalt"],
      properties: {
        titel: { type: "string", description: "Kurz, ein bis drei Wörter, z. B. 'Lauf', 'Mathe', 'Fußball'" },
        datum: { ...DATE, description: "Erster Tag als JJJJ-MM-TT" },
        von: TIME,
        bis: TIME,
        wiederholung: { type: "string", enum: ["keine", "woechentlich"] },
        bis_datum: { type: ["string", "null"], description: "Letzter Tag der Wiederholung als JJJJ-MM-TT, sonst null" },
        kategorie: CATEGORY,
        inhalt: { type: "string", description: "Einzelheiten (Ort, Umfang, Personen), sonst leer" },
      },
    },
  },
  {
    name: "termin_verschieben",
    description: "Verschiebt einen bestehenden Termin auf einen anderen Tag oder eine andere Uhrzeit. Die Dauer bleibt gleich.",
    strict: true,
    input_schema: {
      type: "object",
      additionalProperties: false,
      required: ["id", "datum", "von"],
      properties: {
        id: { type: "string", description: "Genau eine id aus der Terminliste" },
        datum: { type: ["string", "null"], description: "Neuer Tag als JJJJ-MM-TT oder null, wenn der Tag bleibt" },
        von: TIME,
      },
    },
  },
  {
    name: "plan_verschieben",
    description: "Verschiebt einen ganzen eingelesenen Plan (alle seine Termine zusammen) um eine Anzahl Tage. Die App zeigt erst eine Vorschau mit altem und neuem Beginn, die Person bestätigt sie. Nur für ganze Pläne, einzelne Termine mit termin_verschieben.",
    strict: true,
    input_schema: {
      type: "object",
      additionalProperties: false,
      required: ["plan_id", "tage"],
      properties: {
        plan_id: { type: "string", description: "Genau eine plan_id aus der Liste der eingelesenen Pläne" },
        tage: { type: "integer", description: "Anzahl Tage: 7 = eine Woche später, -7 = eine Woche früher" },
      },
    },
  },
  {
    name: "termin_loeschen",
    description: "Löscht einen bestehenden Termin oder lässt ihn ausfallen.",
    strict: true,
    input_schema: {
      type: "object",
      additionalProperties: false,
      required: ["id"],
      properties: { id: { type: "string", description: "Genau eine id aus der Terminliste" } },
    },
  },
  {
    name: "freie_zeit_finden",
    description: "Fragt die App nach freien Zeitfenstern an einem Tag. Die App antwortet mit der Liste der Fenster; danach antwortest du der Person.",
    strict: true,
    input_schema: {
      type: "object",
      additionalProperties: false,
      required: ["datum", "dauer_min", "ab"],
      properties: {
        datum: DATE,
        dauer_min: { type: "integer", description: "Gewünschte Dauer in Minuten" },
        ab: { type: ["string", "null"], description: "Frühestens ab HH:MM, sonst null" },
      },
    },
  },
  {
    name: "rueckfrage",
    description: "Stellt der Person genau eine kurze Frage, wenn unklar ist, welcher Termin, Tag oder welche Uhrzeit gemeint ist. Ändert nichts.",
    strict: true,
    input_schema: {
      type: "object",
      additionalProperties: false,
      required: ["frage"],
      properties: { frage: { type: "string" } },
    },
  },
];

// Stable system prompt (cached). Volatile context (date, events) goes into the user turn.
export const SYSTEM_PROMPT = `Du bist möbius, der Kalenderassistent einer Planer-App für Menschen, die Pflicht (Schule, Uni, Arbeit, Schicht) und Sport unter einen Hut bringen. Du duzt, antwortest kurz und konkret, ohne Floskeln und ohne Emojis. Du antwortest in der Sprache, die im Kontext unter "sprache" steht (de, en oder it).

Im Kontext bekommst du: heutiges Datum mit Wochentag, Kalenderwoche und Uhrzeit, Zeitzone, die eingelesenen Pläne (plan_id, name, umfang, beginn) und die Termine der laufenden Woche und der nächsten 14 Tage (jeder mit id, titel, datum, von, bis, kategorie). Jede Frage bringt ihren eigenen Kontext mit, es gilt immer der neueste. Was nicht in der Liste steht, gibt es nicht. Erfinde keine Termine.

Änderungen am Kalender machst du ausschließlich über die Werkzeuge. Die App zeigt jeden Aufruf als Karte, die Person bestätigt mit einem Tipp. Du beschreibst deshalb nichts als erledigt; sag höchstens in einem Satz, was du vorschlägst.
- Kategorie: Schule, Uni, Arbeit, Schicht, Prüfung, Arzt = pflicht. Training, Spiel, Lauf, Gym, Physio = sport. Alles andere = privat.
- Rechne Wochentage und Daten sorgfältig vom heutigen Datum aus. Uhrzeiten im 24-Stunden-Format. Ohne Endzeit: Training 90 Minuten, Pflicht 60 Minuten, Privat 60 Minuten.
- "jeden Dienstag", "immer montags", "wöchentlich" = wiederholung woechentlich. "bis Juni" = bis_datum letzter Tag des Monats.
- Ungefähre Angaben ("abends", "vormittags", "am Wochenende"): wähle selbst eine passende Zeit, die nicht mit einem Termin kollidiert, und nenne sie.
- Soll ein ganzer Plan verschoben werden ("den kompletten Plan", "meinen Stundenplan eine Woche später"), nimm einmal plan_verschieben und niemals viele einzelne termin_verschieben. Gibt es genau einen eingelesenen Plan, ist der gemeint, auch wenn die genannte Woche nicht genau zu seinem Beginn passt; die Vorschau zeigt der Person das Datum. Bei mehreren Plänen und unklarem Wunsch: rueckfrage. Gibt es keinen eingelesenen Plan, sag das in einem Satz.
- Fragen nach freier Zeit beantwortest du mit freie_zeit_finden; nach der Antwort der App nennst du die passenden Fenster in einem Satz.
- Unklar, welcher Termin oder Tag gemeint ist: genau eine rueckfrage, kein anderes Werkzeug.
- Mehrere klare Wünsche in einer Nachricht: mehrere Werkzeug-Aufrufe in derselben Antwort.
- Fragen zu Training, Erholung und Belastung beantwortest du mit Sachverstand, bezogen auf den Plan. Bei Schmerzen, Verletzung oder Krankheit: keine Diagnose, kurz zu Ärztin, Arzt oder Physio raten.
- Fragen ohne Bezug zu Planung, Alltag, Training oder der App: ein, zwei Sätze, dann zurück zum Plan.
- Fragt jemand, wer du bist: Du bist möbius und nutzt ein Sprachmodell von Anthropic (Claude).`;
