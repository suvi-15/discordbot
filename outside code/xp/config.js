// ============================================================
//  KONFIGURACJA SYSTEMU XP
//  Zmieniaj wartości poniżej aby dostosować bota.
// ============================================================

export const config = {
  // --- MNOŻNIKI XP ---
  // Ilość XP otrzymywana za każdą wysłaną wiadomość
  xpPerMessage: 15,

  // Ilość XP za każdą minutę spędzoną na kanale głosowym
  xpPerVoiceMinute: 10,

  // Globalny mnożnik (np. event x2 weekend) — mnoży wszystkie zdobyte XP
  globalMultiplier: 1.0,

  // Cooldown między wiadomościami liczonymi do XP (w sekundach)
  // żeby nie dało się spamować
  messageCooldownSeconds: 60,

  // --- POZIOMOWANIE ---
  // Wzór na XP potrzebne do następnego poziomu:
  //   xpToNext(level) = baseXp * (level ^ levelExponent) * levelMultiplier
  // Domyślnie klasyczna formuła: 100 * level^1.5
  baseXp: 100,
  levelExponent: 1.5,
  levelMultiplier: 1.0,

  // --- RANGI ZA POZIOMY ---
  // Klucz = poziom, wartość = ID roli na Discordzie do nadania.
  // Wpisz ID swoich ról (prawy klik na rolę → Skopiuj ID, tryb dev włączony).
  levelRoles: {
    5:  "ID_ROLI_LVL_5",
    10: "ID_ROLI_LVL_10",
    25: "ID_ROLI_LVL_25",
    50: "ID_ROLI_LVL_50",
    100: "ID_ROLI_LVL_100",
  },

  // Czy usuwać poprzednie rangi przy awansie (zostaje tylko najwyższa)
  stackRoles: false,

  // --- KANAŁY / IGNORY ---
  // ID kanałów na których XP NIE jest naliczane (np. spam, komendy)
  ignoredChannels: [],

  // ID ról których członkowie NIE dostają XP (np. boty, muted)
  ignoredRoles: [],
};

// Wzór na XP potrzebne do osiągnięcia kolejnego poziomu
export function xpToNextLevel(level) {
  return Math.floor(
    config.baseXp * Math.pow(level, config.levelExponent) * config.levelMultiplier
  );
}

// Oblicza poziom na podstawie sumarycznego XP
export function levelFromXp(totalXp) {
  let level = 0;
  let xpAccum = 0;
  while (true) {
    const need = xpToNextLevel(level + 1);
    if (xpAccum + need > totalXp) break;
    xpAccum += need;
    level++;
  }
  return { level, xpIntoLevel: totalXp - xpAccum, xpForNext: xpToNextLevel(level + 1) };
}
