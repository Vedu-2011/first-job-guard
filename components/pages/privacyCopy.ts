import type { Lang } from "@/lib/i18n";

/**
 * The words of /privacy. Every line describes what the code does today. If you change what is stored, sent or logged, change
 * this page and its date in the same commit (tests/meta/privacy.test.ts checks the numbers against lib/server/limits.ts).
 */
export interface PrivacyCopy {
  title: string;
  updated: string;
  shortTitle: string;
  short: string[];
  sections: { id: string; title: string; text?: string[]; list?: string[]; links?: [string, string][] }[];
  eraseTitle: string;
  eraseText: string;
  eraseButton: string;
  eraseAsk: string;
  erased: string;
  eraseMore: string[];
  contactTitle: string;
  contact: string;
  contactLink: string;
  contactAfter: string;
}

const VERCEL = "https://vercel.com/legal/privacy-notice";
const UPSTASH = "https://upstash.com/trust/privacy.pdf";
const CLAUDE = "https://privacy.claude.com/en/articles/7996866-how-long-do-you-store-my-organization-s-data";

export const PRIVACY_COPY: Record<Lang, PrivacyCopy> = {
  en: {
    title: "Privacy",
    updated: "Last updated December 24, 2026",
    shortTitle: "The short version",
    short: [
      "No account, no ads, no cookies and no trackers.",
      "Your age group, shifts and pay stay in this browser.",
      "Two things leave it, and only when you choose: a photo you pick and a story you write. An AI company reads them. I don't keep a copy.",
    ],
    sections: [
      {
        id: "device",
        title: "What stays on your device",
        text: ["The app saves these in your browser so your week is still there next time. They are never sent to me:"],
        list: [
          "your age group, the states you work in, your city if you typed it, and whether school is in session",
          "your shifts",
          "the last paystub you checked: dates, hours, pay, deductions and the job's name, if you left it in",
          "small notes for the app, like whether you closed the \"Add to Home Screen\" box",
          "a copy of the app's own pages and rules, so it works offline",
        ],
      },
      {
        id: "photo",
        title: "When you use a photo",
        text: [
          "Your browser makes the photo smaller first. That also takes out hidden details, like where it was taken. If your browser can't open the photo, the original file is sent instead.",
          "The photo goes through this site's server to Anthropic, the AI company that turns it into dates, hours and pay. My server holds it only while it is being read. I don't save it.",
          "A paystub can show your name, address and ID numbers. The check doesn't need them, so cover them before you take the photo. Or type the numbers in: then no photo is sent.",
        ],
      },
      {
        id: "story",
        title: "When you tell a story",
        text: ["Your words, your age group, your states and whether school is in session go through this site's server to Anthropic. I don't save them. Leave out names."],
      },
      {
        id: "companies",
        title: "The companies that help run this",
        list: [
          "Anthropic reads the photos and stories. It usually deletes them within 30 days. It can keep them longer for safety checks or the law.",
          "Vercel runs the website. Like any web host, it gets your network address (IP), your browser type, the page you asked for and the time. The \"Near me\" page asks for one state's list, so Vercel can see which state. A ZIP code you type there stays in your browser.",
          "Upstash holds the counts described below.",
        ],
        links: [["Anthropic: how long it keeps data", CLAUDE], ["Vercel's privacy notice", VERCEL], ["Upstash's privacy policy", UPSTASH]],
      },
      {
        id: "counts",
        title: "Counting photo and story reads",
        text: [
          "Each read costs money, so there is a limit: 8 a minute and 40 a day from one internet connection, plus a daily limit for everyone together.",
          "To count, the server scrambles your network address into a code. Upstash stores the code and a number. They erase themselves after 24 hours, and the code is different each day. Your photo, your words and your real address are not in there.",
          "If a read fails, the server's log says which reader failed and what kind of error it was. It never logs your photo, your words or your address.",
        ],
      },
      {
        id: "extension",
        title: "The Chrome extension",
        text: [
          "It reads a job listing only after you click it. The listing's words never leave your browser. It saves your age group, state, school choice and language in your browser until you remove the extension.",
          "If you ask it to write questions, it opens this site with the facts it found after a # in the link. Browsers don't send that part to the server, but the link does stay in your browser history.",
        ],
      },
      {
        id: "links",
        title: "Links and messages",
        text: ["The app never sends a message for you. You copy it, or open it in your own messages or email app. Links to the Department of Labor, state offices and other sites follow those sites' own privacy rules."],
      },
      {
        id: "young",
        title: "If you're under 18",
        text: ["This app is made for teens, and it never asks for your name, school, email or phone number. If you're under 13, ask a parent before you send a photo or a story."],
      },
    ],
    eraseTitle: "Erase your information",
    eraseText: "This button erases everything you saved here: age group, states, shifts and paystub. It works on this browser only.",
    eraseButton: "Erase it from this browser",
    eraseAsk: "Erase your age group, shifts and paystub from this browser? This can't be undone.",
    erased: "Done. Nothing you typed is saved in this browser now.",
    eraseMore: [
      "To remove the extension's settings, remove the extension.",
      "I have no copy of your photos or stories, so there is nothing for me to look up or delete. Anthropic deletes what it got on the schedule above.",
    ],
    contactTitle: "Questions",
    contact: "Ask on the project's",
    contactLink: "public GitHub page",
    contactAfter: ". Anyone can read it, so don't post personal details or photos there. If this page changes, the date at the top changes too.",
  },
  es: {
    title: "Privacidad",
    updated: "Última actualización: 24 de diciembre de 2026",
    shortTitle: "En pocas palabras",
    short: [
      "Sin cuenta, sin anuncios, sin cookies y sin rastreadores.",
      "Tu grupo de edad, tus turnos y tu pago se quedan en este navegador.",
      "Solo dos cosas salen de él, y solo si tú quieres: una foto que eliges y una historia que escribes. Una empresa de IA las lee. Yo no guardo copia.",
    ],
    sections: [
      {
        id: "device",
        title: "Lo que se queda en tu dispositivo",
        text: ["La app guarda esto en tu navegador para que tu semana siga ahí la próxima vez. Nunca me llega a mí:"],
        list: [
          "tu grupo de edad, los estados donde trabajas, tu ciudad si la escribiste y si hay clases",
          "tus turnos",
          "el último talón de pago que revisaste: fechas, horas, pago, descuentos y el nombre del trabajo, si lo dejaste",
          "notas pequeñas de la app, como si cerraste el aviso de \"Agregar a inicio\"",
          "una copia de las páginas y las reglas de la app, para que funcione sin internet",
        ],
      },
      {
        id: "photo",
        title: "Cuando usas una foto",
        text: [
          "Primero tu navegador hace la foto más pequeña. Eso también quita datos ocultos, como dónde se tomó. Si tu navegador no puede abrir la foto, se envía el archivo original.",
          "La foto pasa por el servidor de este sitio y llega a Anthropic, la empresa de IA que la convierte en fechas, horas y pago. Mi servidor la tiene solo mientras se lee. No la guardo.",
          "Un talón de pago puede mostrar tu nombre, tu dirección y números de identificación. La revisión no los necesita, así que tápalos antes de tomar la foto. O escribe los números a mano: así no se envía ninguna foto.",
        ],
      },
      {
        id: "story",
        title: "Cuando cuentas una historia",
        text: ["Tus palabras, tu grupo de edad, tus estados y si hay clases pasan por el servidor de este sitio y llegan a Anthropic. No los guardo. No escribas nombres."],
      },
      {
        id: "companies",
        title: "Las empresas que ayudan a que esto funcione",
        list: [
          "Anthropic lee las fotos y las historias. Normalmente las borra en 30 días o menos. Puede guardarlas más tiempo por revisiones de seguridad o por ley.",
          "Vercel mantiene el sitio en internet. Como cualquier servicio así, recibe tu dirección de red (IP), tu tipo de navegador, la página que pediste y la hora. La página \"Cerca de mí\" pide la lista de un estado, así que Vercel puede ver cuál. El código postal que escribes ahí se queda en tu navegador.",
          "Upstash guarda los conteos que se explican abajo.",
        ],
        links: [["Anthropic: cuánto tiempo guarda los datos (en inglés)", CLAUDE], ["Aviso de privacidad de Vercel (en inglés)", VERCEL], ["Política de privacidad de Upstash (en inglés)", UPSTASH]],
      },
      {
        id: "counts",
        title: "Cómo se cuentan las lecturas",
        text: [
          "Cada lectura de una foto o una historia cuesta dinero, así que hay un límite: 8 por minuto y 40 al día desde una misma conexión, más un límite diario para todos juntos.",
          "Para contar, el servidor convierte tu dirección de red en un código revuelto. Upstash guarda el código y un número. Se borran solos después de 24 horas, y el código cambia cada día. Ahí no están tu foto, tus palabras ni tu dirección real.",
          "Si una lectura falla, el registro del servidor dice qué lector falló y qué tipo de error fue. Nunca guarda ahí tu foto, tus palabras ni tu dirección.",
        ],
      },
      {
        id: "extension",
        title: "La extensión de Chrome",
        text: [
          "Lee un anuncio de trabajo solo después de que haces clic. Las palabras del anuncio nunca salen de tu navegador. Guarda tu grupo de edad, tu estado, si hay clases y tu idioma en tu navegador hasta que quites la extensión.",
          "Si le pides que escriba preguntas, abre este sitio con los datos que encontró después de un # en el enlace. Los navegadores no envían esa parte al servidor, pero el enlace sí queda en el historial de tu navegador.",
        ],
      },
      {
        id: "links",
        title: "Enlaces y mensajes",
        text: ["La app nunca envía un mensaje por ti. Tú lo copias o lo abres en tu propia app de mensajes o de correo. Los enlaces al Departamento de Trabajo, a oficinas estatales y a otros sitios siguen las reglas de privacidad de esos sitios."],
      },
      {
        id: "young",
        title: "Si tienes menos de 18 años",
        text: ["Esta app es para jóvenes, y nunca te pide tu nombre, tu escuela, tu correo ni tu teléfono. Si tienes menos de 13 años, pregúntale a tu mamá, tu papá o la persona que te cuida antes de enviar una foto o una historia."],
      },
    ],
    eraseTitle: "Borra tu información",
    eraseText: "Este botón borra todo lo que guardaste aquí: grupo de edad, estados, turnos y talón de pago. Solo funciona en este navegador.",
    eraseButton: "Borrarla de este navegador",
    eraseAsk: "¿Borrar tu grupo de edad, tus turnos y tu talón de pago de este navegador? No se puede deshacer.",
    erased: "Listo. Ya no queda guardado en este navegador nada de lo que escribiste.",
    eraseMore: [
      "Para quitar los ajustes de la extensión, quita la extensión.",
      "No tengo copia de tus fotos ni de tus historias, así que no hay nada que yo pueda buscar o borrar. Anthropic borra lo que recibió en el plazo que se explica arriba.",
    ],
    contactTitle: "Preguntas",
    contact: "Pregunta en la",
    contactLink: "página pública del proyecto en GitHub",
    contactAfter: ". Cualquiera puede leerla, así que no pongas ahí datos personales ni fotos. Si esta página cambia, también cambia la fecha de arriba.",
  },
};
