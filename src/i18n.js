// The module's own texts; Edrys.language picks one, English when it or a text
// is missing. users_* follow Intl.PluralRules categories.
const TEXTS = {
  en: {
    light: "Light",
    connecting: "connecting…",
    users_one: "user in this station",
    users_other: "users in this station",
    stationOnly: "station only",
    stationOnlyNote: "Only the station switches the light.",
    notConfigured: "not configured",
    notConfiguredNote: "Set lightIp (the IP address of the Elgato light) in this module's station settings.",
    error: "error",
    switching: "switching…",
    on: "on",
    off: "off",
    answered: "it answered {status}",
    switchFailed:
      "Could not switch the light: the light server at {url} failed ({reason}). Is it running on this machine and can it reach {ip}?",
  },
  de: {
    light: "Licht",
    connecting: "verbinde…",
    users_one: "Person in dieser Station",
    users_other: "Personen in dieser Station",
    stationOnly: "nur Station",
    stationOnlyNote: "Nur die Station schaltet das Licht.",
    notConfigured: "nicht eingerichtet",
    notConfiguredNote: "Lege lightIp (die IP-Adresse des Elgato-Lichts) in den Stationseinstellungen dieses Moduls fest.",
    error: "Fehler",
    switching: "schalte…",
    on: "an",
    off: "aus",
    answered: "Antwort {status}",
    switchFailed:
      "Das Licht konnte nicht geschaltet werden: der Lichtserver unter {url} ist fehlgeschlagen ({reason}). Läuft er auf diesem Rechner und erreicht er {ip}?",
  },
  uk: {
    light: "Світло",
    connecting: "з'єднання…",
    users_one: "користувач на цій станції",
    users_few: "користувачі на цій станції",
    users_many: "користувачів на цій станції",
    users_other: "користувача на цій станції",
    stationOnly: "лише станція",
    stationOnlyNote: "Світло вмикає лише станція.",
    notConfigured: "не налаштовано",
    notConfiguredNote: "Задайте lightIp (IP-адресу світильника Elgato) у налаштуваннях станції цього модуля.",
    error: "помилка",
    switching: "перемикання…",
    on: "увімк.",
    off: "вимк.",
    answered: "відповідь {status}",
    switchFailed:
      "Не вдалося перемкнути світло: сервер світла за адресою {url} дав збій ({reason}). Чи працює він на цьому комп'ютері й чи має доступ до {ip}?",
  },
  ar: {
    light: "الإضاءة",
    connecting: "جارٍ الاتصال…",
    users_one: "مستخدم في هذه المحطة",
    users_two: "مستخدمان في هذه المحطة",
    users_few: "مستخدمين في هذه المحطة",
    users_many: "مستخدمًا في هذه المحطة",
    users_other: "مستخدم في هذه المحطة",
    stationOnly: "المحطة فقط",
    stationOnlyNote: "المحطة وحدها تتحكم في الإضاءة.",
    notConfigured: "غير مُعدّ",
    notConfiguredNote: "اضبط lightIp (عنوان IP لمصباح Elgato) في إعدادات المحطة لهذه الوحدة.",
    error: "خطأ",
    switching: "جارٍ التبديل…",
    on: "تشغيل",
    off: "إيقاف",
    answered: "كان الرد {status}",
    switchFailed:
      "تعذر تبديل الإضاءة: فشل خادم الإضاءة على {url} ({reason}). هل يعمل على هذا الجهاز ويمكنه الوصول إلى {ip}؟",
  },
  es: {
    light: "Luz",
    connecting: "conectando…",
    users_one: "usuario en esta estación",
    users_other: "usuarios en esta estación",
    stationOnly: "solo estación",
    stationOnlyNote: "Solo la estación enciende y apaga la luz.",
    notConfigured: "sin configurar",
    notConfiguredNote: "Define lightIp (la dirección IP de la luz Elgato) en los ajustes de estación de este módulo.",
    error: "error",
    switching: "cambiando…",
    on: "encendida",
    off: "apagada",
    answered: "respondió {status}",
    switchFailed:
      "No se pudo cambiar la luz: el servidor de luz en {url} falló ({reason}). ¿Está en marcha en este equipo y puede llegar a {ip}?",
  },
};

for (const [lang, texts] of Object.entries(TEXTS)) {
  console.assert(
    Object.keys(TEXTS.en).every((key) => key in texts),
    `station-lights-module: texts missing in ${lang}`
  );
}

function language() {
  const lang = (Edrys.language || "en").split("-")[0];
  return TEXTS[lang] ? lang : "en";
}

function t(key, vars = {}) {
  const text = TEXTS[language()][key] || TEXTS.en[key];
  return text.replace(/\{(\w+)\}/g, (_, name) => vars[name] ?? "");
}

function usersText(count) {
  const key = "users_" + new Intl.PluralRules(language()).select(count);
  return key in TEXTS[language()] ? t(key) : t("users_other");
}

function translatePage() {
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    el.textContent = t(el.dataset.i18n);
  });
}
