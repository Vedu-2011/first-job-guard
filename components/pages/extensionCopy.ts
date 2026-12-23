import type { Lang } from "@/lib/i18n";
import pl from "@/lib/photoListingResults.json";

const { unclear, unclearFlagged } = pl.listings;

/** Words for the /extension page and the extension's draft page. Kept here so the shared i18n files stay untouched. */
export const EXT_COPY = {
  en: {
    title: "Check a job listing before you apply",
    sub: "A free Chrome extension. Open a job listing, click the yellow checkmark icon, pick your age and state, and it tells you if the job looks OK for your age.",
    download: "Download the extension (.zip)",
    size: "About 145 KB. Works in Chrome and Edge on a computer.",
    stepsTitle: "Install it in 1 minute",
    steps: [
      ["Download the zip", "Use the button above, then unzip the file. You get a folder called first-job-guard-extension."],
      ["Open the extensions page", "Type chrome://extensions in the address bar and press Enter."],
      ["Turn on Developer mode", "It's the switch in the top right corner."],
      ["Click Load unpacked", "Pick the folder you unzipped. The yellow checkmark icon shows up next to the address bar (pin it from the puzzle-piece menu)."],
      ["Check a listing", "Open a job on Indeed, Snagajob or an employer's site, click the yellow checkmark icon and press Check this listing."],
    ] as [string, string][],
    shotsTitle: "What it looks like",
    shotHazard: "A deli job for a 16-year-old in Texas: the meat slicer and the cardboard baler may break federal rules for under-18s.",
    shotOk: "A cashier job for a 14-year-old in California: the tasks and hours look OK.",
    howTitle: "How it decides",
    how: [
      "It reads the listing text only when you click. It finds the tasks (like a meat slicer or a fryer), the shift times and the weekly hours.",
      "The same rule engine as this website checks them against federal and state child labor rules for your age.",
      `If the listing doesn't say enough, it should tell you "Can't tell". In my first test it still flagged ${unclearFlagged} of ${unclear} ads like that.`,
      "\"Draft my questions for the employer\" opens this site with a polite message to the employer. You edit it and send it yourself.",
    ],
    testedTitle: "How well it works so far",
    privacyTitle: "Privacy",
    privacy: "No account, no tracking, no AI. The listing text never leaves your computer. Your age and state are saved only in your browser. The extension can only read a tab after you click it.",
    paste: "Listing won't load? Open the extension and use \"Or paste the job text\".",
  },
  es: {
    title: "Revisa un anuncio de trabajo antes de aplicar",
    sub: "Una extensión gratis para Chrome. Abre un anuncio, haz clic en el ícono amarillo de la palomita, elige tu edad y estado, y te dice si el trabajo parece bien para tu edad.",
    download: "Descargar la extensión (.zip)",
    size: "Unos 145 KB. Funciona en Chrome y Edge en una computadora.",
    stepsTitle: "Instálala en 1 minuto",
    steps: [
      ["Descarga el zip", "Usa el botón de arriba y descomprime el archivo. Te queda una carpeta llamada first-job-guard-extension."],
      ["Abre la página de extensiones", "Escribe chrome://extensions en la barra de direcciones y presiona Enter."],
      ["Activa el Modo de desarrollador", "Es el interruptor arriba a la derecha."],
      ["Haz clic en Cargar descomprimida", "Elige la carpeta que descomprimiste. El ícono amarillo aparece junto a la barra de direcciones (fíjalo desde el menú de la pieza de rompecabezas)."],
      ["Revisa un anuncio", "Abre un trabajo en Indeed, Snagajob o el sitio de una empresa, haz clic en el ícono amarillo de la palomita y presiona Revisar este anuncio."],
    ] as [string, string][],
    shotsTitle: "Cómo se ve",
    shotHazard: "Un trabajo de salchichonería para alguien de 16 años en Texas: la rebanadora de carne y la compactadora de cartón pueden romper reglas federales para menores de 18.",
    shotOk: "Un trabajo de cajero para alguien de 14 años en California: las tareas y las horas parecen bien.",
    howTitle: "Cómo decide",
    how: [
      "Lee el texto del anuncio solo cuando haces clic. Busca las tareas (como una rebanadora o una freidora), los horarios y las horas por semana.",
      "El mismo motor de reglas de este sitio las compara con las reglas federales y estatales de trabajo infantil para tu edad.",
      `Si el anuncio no dice lo suficiente, debería decirte "No puedo saberlo". En mi primera prueba, aun así marcó ${unclearFlagged} de ${unclear} anuncios así.`,
      "\"Escribir mis preguntas para el empleador\" abre este sitio con un mensaje amable para la empresa. Tú lo editas y lo envías.",
    ],
    testedTitle: "Qué tan bien funciona hasta ahora",
    privacyTitle: "Privacidad",
    privacy: "Sin cuenta, sin rastreo, sin IA. El texto del anuncio nunca sale de tu computadora. Tu edad y estado se guardan solo en tu navegador. La extensión solo puede leer una pestaña después de que haces clic.",
    paste: "¿El anuncio no carga? Abre la extensión y usa \"O pega el texto del trabajo\".",
  },
} satisfies Record<Lang, unknown>;

export const DRAFT_COPY = {
  en: {
    title: "Questions for the employer",
    intro: "From the job listing you checked with the extension. Edit the message, then copy it or email it yourself.",
    label: "Your message",
    copy: "Copy message",
    copied: "Copied",
    email: "Open in email",
    found: "What the extension found",
    noLink: "This link doesn't have a listing check in it.",
    noLinkText: "Open a job listing, check it with the extension, then press \"Draft my questions for the employer\".",
    getIt: "Get the extension",
    youSend: "You send it, not the app.",
    subject: "A question about the job listing",
  },
  es: {
    title: "Preguntas para la empresa",
    intro: "Del anuncio de trabajo que revisaste con la extensión. Edita el mensaje y luego cópialo o envíalo tú por correo.",
    label: "Tu mensaje",
    copy: "Copiar mensaje",
    copied: "Copiado",
    email: "Abrir en el correo",
    found: "Lo que encontró la extensión",
    noLink: "Este enlace no trae la revisión de un anuncio.",
    noLinkText: "Abre un anuncio de trabajo, revísalo con la extensión y presiona \"Escribir mis preguntas para el empleador\".",
    getIt: "Obtener la extensión",
    youSend: "Tú lo envías, no la app.",
    subject: "Una pregunta sobre el anuncio de trabajo",
  },
} satisfies Record<Lang, unknown>;
