import type { Lang } from "@/lib/i18n";

/**
 * Words for /pushed, the "Someone's pushing me to work more" page. Kept here so the shared i18n files stay untouched.
 * Every rule sentence links to the official page it came from (opened Dec 25, 2026; see docs/CREDITS.md).
 */
export const PRESSURE_SOURCES = {
  /** WHD Fact Sheet #43: hours for 14-15, no federal hour limit at 16+ */
  hours: "https://www.dol.gov/agencies/whd/fact-sheets/43-child-labor-non-agriculture",
  /** WHD Fact Sheet #22: work the employer knows about, or has reason to believe is going on, is work time */
  clock: "https://www.dol.gov/agencies/whd/fact-sheets/22-flsa-hours-worked",
  /** DOL "Breaks and Meal Periods": federal law doesn't require breaks; short ones are paid */
  breaks: "https://www.dol.gov/general/topic/workhours/breaks",
  /** WHD Fact Sheet #77A: spoken or written complaints; "most courts" on complaints to your own boss */
  retaliation: "https://www.dol.gov/agencies/whd/fact-sheets/77a-flsa-prohibiting-retaliation",
  /** WHD retaliation page: names youth employment, and asking about pay, hours or other rights */
  rights: "https://www.dol.gov/agencies/whd/retaliation",
  /** California Education Code 49110.5 (AB 800, Ch. 271, Stats. 2023) */
  caSheet: "https://leginfo.legislature.ca.gov/faces/codes_displaySection.xhtml?lawCode=EDC&sectionNum=49110.5",
} as const;

/**
 * The California line stays off until a person opens PRESSURE_SOURCES.caSheet and checks it. leginfo refused the tools
 * (HTTP 403) on Dec 25, 2026. The state education department's own AB 800 document agrees with the line.
 * To turn it on, change this to true.
 */
export const CA_SHEET_CONFIRMED: boolean = false;

export type SituationId = "late" | "clock" | "breaks";
export interface Situation {
  id: SituationId;
  /** the button at the top */
  pick: string;
  title: string;
  rule: string;
  /** [words, which official page] */
  sources: [string, keyof typeof PRESSURE_SOURCES][];
  steps: string[];
  /** [words, English path] of the page in this app that helps */
  tool: [string, string];
  /** a text the teen can send; the parts in [brackets] are theirs to fill in */
  script: string;
}

interface PressureCopy {
  title: string;
  lead: string;
  pickTitle: string;
  /** for a push that comes from home; jumps to "You can bring someone with you" */
  fromHome: string;
  situations: Situation[];
  textLabel: string;
  fillIn: string;
  copy: string;
  copied: string;
  copyFailed: string;
  sms: string;
  punishTitle: string;
  punish: string[];
  punishSources: [string, keyof typeof PRESSURE_SOURCES][];
  callTitle: string;
  call: string;
  callState: string;
  callButton: string;
  complaint: string;
  stateOffice: string;
  togetherTitle: string;
  together: [string, string][];
  caSheet: string;
  caSource: string;
  familyTitle: string;
  familyQ: string;
  yes: string;
  no: string;
  familyRules: string;
  teenTitle: string;
  teen: string[];
  parentTitle: string;
  parent: string;
  safetyNote: string;
  research: string;
}

export const PRESSURE_COPY: Record<Lang, PressureCopy> = {
  en: {
    title: "Someone's pushing me to work more",
    lead: "It might be your boss, a parent, or money being tight. Here's what the rules say, what to do, and words you can send.",
    pickTitle: "What are they asking you to do?",
    fromHome: "Is it a parent, or money at home? See who can help",
    situations: [
      {
        id: "late",
        pick: "Stay longer than the rules allow",
        title: "They want me to stay longer",
        rule: "If you're 14 or 15, federal rules for most jobs say 3 hours at most on a school day and 18 in a school week. On a day with no school it's 8 hours, and in a week with no school it's 40. Work has to be outside school hours, from 7 AM to 7 PM (9 PM from June 1 to Labor Day). At 16 or 17 there's no federal limit on hours, but some states have one.",
        sources: [["Federal hours for teens", "hours"]],
        steps: [
          "Check the shift here first, so you know which rule it may break.",
          "Before the shift starts, tell your boss what time you have to stop. Don't wait until the end.",
          "Save the texts. Write down who asked you, the day and the time.",
        ],
        tool: ["Check my shifts", "/shifts"],
        script: "Hi, I have to stop at [time] on [day]. Staying later may break the work rules for my age. Can someone else cover the rest?",
      },
      {
        id: "clock",
        pick: "Work off the clock",
        title: "They want me to clock out and keep working",
        rule: "In most hourly jobs, if your boss knows you're working, or has reason to think so, that time counts as work and should be paid. That can be true even if nobody asked you to stay.",
        sources: [["What counts as work time", "clock"]],
        steps: [
          "Clock out only when you're done working.",
          "Every day, write down when you really start and stop.",
          "Compare your notes with your paystub.",
        ],
        tool: ["Check a paystub", "/paystub"],
        script: "Hi, on [day] I was asked to keep working after I clocked out, and I worked until [time]. Can you add that time to my hours? I need to stay clocked in while I'm working.",
      },
      {
        id: "breaks",
        pick: "Skip my breaks",
        title: "They want me to skip my breaks",
        rule: "Federal law doesn't make bosses give breaks, but many states do, and some have extra break rules for teens. If you get a short break (about 5 to 20 minutes), it should be paid. If you have to work through an unpaid meal break, that time should usually be paid too.",
        sources: [["Federal page on breaks", "breaks"], ["Working through a meal", "clock"]],
        steps: [
          "Add your shift here with your break time. If I have a break rule for your state, I check it.",
          "Ask when your break is at the start of the shift.",
          "Write down each break you missed.",
        ],
        tool: ["Check my shifts", "/shifts"],
        script: "Hi, I haven't had my break yet today. When can I take it? My state may require one at my age.",
      },
    ],
    textLabel: "A text you can send",
    fillIn: "Change the parts in [brackets]. You send it, not me.",
    copy: "Copy",
    copied: "Copied",
    copyFailed: "Couldn't copy. Press and hold the text to copy it.",
    sms: "Open in Messages",
    punishTitle: "It's illegal to punish you for a pay or child labor complaint",
    punish: [
      "Federal law says a boss can't fire you or treat you worse because you complained about your pay or about child labor rules. You can complain out loud or in writing. Most courts say that covers a complaint to your own boss too.",
      "This may not cover saying no to a shift, or a complaint about a state rule, like breaks. Your state may have its own protection, so ask your state labor office.",
      "Worried about losing your job? Talk to an adult you trust, or call first. If things get worse after you speak up, write down what changed and when.",
    ],
    punishSources: [["What a boss can't do", "rights"], ["Complaints out loud or in writing", "retaliation"]],
    callTitle: "Who to call",
    call: "The U.S. Wage and Hour Division answers questions about hours and pay. It keeps complaints confidential.",
    callState: "For breaks, or for hours at 16 or 17, start with your state labor office.",
    callButton: "Call 1-866-487-9243",
    complaint: "How to file a complaint",
    stateOffice: "Find my state labor office",
    togetherTitle: "You can bring someone with you",
    together: [
      ["A parent or another adult you trust", "They can read your text first, sit with you when you call, or come with you to talk to your boss."],
      ["The school office that handles work permits", "Tell them if your hours are too long. Not every state uses work permits, but your school can still listen."],
      ["A school counselor", "Good to talk to if the push comes from home, or if your family needs the money. They may know where to find help."],
    ],
    caSheet: "Your school must give you a labor-rights sheet when it signs your work permit.",
    caSource: "California Education Code 49110.5",
    familyTitle: "When your boss is family",
    familyQ: "Is your boss your parent, or is it a family business?",
    yes: "Yes",
    no: "No",
    familyRules: "Some rules are different when your parents own the whole business. This app checks the usual rules, so call to ask which ones are for you.",
    teenTitle: "Before your shift",
    teen: [
      "Before you start a new task, ask your parent to show you how to do it safely.",
      "If something feels unsafe, it's okay to pause and ask for help.",
      "If it's hard to bring up a safety concern with your parent, who's another adult you'd feel comfortable talking to?",
    ],
    parentTitle: "For parents",
    parent: "Tell your teen up front that you want them to speak up, even when work's busy, and agree on who else they can go to with a concern.",
    safetyNote: "General workplace safety information.",
    research: "Based on research by Rabbani et al. (2025).",
  },
  es: {
    title: "Me presionan para que trabaje más",
    lead: "Puede ser tu jefe, uno de tus padres o que falte dinero en casa. Aquí está lo que dicen las reglas, qué hacer y un mensaje que puedes enviar.",
    pickTitle: "¿Qué te piden que hagas?",
    fromHome: "¿Es tu mamá, tu papá o el dinero en casa? Mira quién puede ayudarte",
    situations: [
      {
        id: "late",
        pick: "Quedarme más de lo que permiten las reglas",
        title: "Quieren que me quede más tiempo",
        rule: "Si tienes 14 o 15 años, las reglas federales ponen un límite en la mayoría de los trabajos: 3 horas en un día de clases y 18 en una semana de clases. En un día sin clases son 8 horas, y en una semana sin clases son 40. Tiene que ser fuera del horario de clases, de 7 a. m. a 7 p. m. (9 p. m. del 1 de junio al Día del Trabajo, en septiembre). A los 16 o 17 no hay límite federal de horas, pero algunos estados sí ponen uno.",
        sources: [["Horas federales para adolescentes (en inglés)", "hours"]],
        steps: [
          "Primero revisa el turno aquí, para saber qué regla puede romper.",
          "Antes de empezar el turno, dile a tu jefe a qué hora tienes que terminar. No esperes hasta el final.",
          "Guarda los mensajes. Anota quién te lo pidió, el día y la hora.",
        ],
        tool: ["Revisar mis turnos", "/shifts"],
        script: "Hola, el [día] tengo que terminar a las [hora]. Quedarme más tarde puede romper las reglas de trabajo para mi edad. ¿Puede alguien más cubrir el resto?",
      },
      {
        id: "clock",
        pick: "Trabajar sin que me cuenten las horas",
        title: "Quieren que marque mi salida y siga trabajando",
        rule: "En la mayoría de los trabajos por hora, si tu jefe sabe que estás trabajando, o tiene motivos para creerlo, ese tiempo cuenta como trabajo y te lo deben pagar. Puede ser así aunque nadie te haya pedido que te quedaras.",
        sources: [["Qué cuenta como tiempo de trabajo (en inglés)", "clock"]],
        steps: [
          "Marca tu salida solo cuando ya terminaste de trabajar.",
          "Anota cada día a qué hora empiezas y terminas de verdad.",
          "Compara tus notas con tu talón de pago.",
        ],
        tool: ["Revisar un talón de pago", "/paystub"],
        script: "Hola, el [día] me pidieron que siguiera trabajando después de marcar mi salida, y trabajé hasta las [hora]. ¿Puede agregar ese tiempo a mis horas? Mientras trabajo, necesito que mis horas sigan contando.",
      },
      {
        id: "breaks",
        pick: "Saltarme mis descansos",
        title: "Quieren que me salte mis descansos",
        rule: "La ley federal no obliga a dar descansos, pero muchos estados sí, y algunos tienen reglas de descanso adicionales para adolescentes. Si te dan un descanso corto (de unos 5 a 20 minutos), te lo deben pagar. Si tienes que trabajar durante un descanso para comer que no te pagan, normalmente también te deben pagar ese tiempo.",
        sources: [["Página federal sobre descansos (en inglés)", "breaks"], ["Trabajar durante la comida (en inglés)", "clock"]],
        steps: [
          "Agrega tu turno aquí con tu descanso. Si tengo una regla de descansos para tu estado, la reviso.",
          "Pregunta a qué hora es tu descanso al empezar el turno.",
          "Anota cada descanso que no te dieron.",
        ],
        tool: ["Revisar mis turnos", "/shifts"],
        script: "Hola, hoy todavía no he tomado mi descanso. ¿A qué hora lo puedo tomar? Puede que mi estado exija uno a mi edad.",
      },
    ],
    textLabel: "Un mensaje que puedes enviar",
    fillIn: "Cambia las partes entre [corchetes]. Lo envías tú, no yo.",
    copy: "Copiar",
    copied: "Copiado",
    copyFailed: "No se pudo copiar. Mantén presionado el texto para copiarlo.",
    sms: "Abrir en Mensajes",
    punishTitle: "Es ilegal castigarte por una queja sobre tu pago o el trabajo de menores",
    punish: [
      "La ley federal dice que un jefe no puede despedirte ni tratarte peor porque te quejaste de tu pago o de las reglas de trabajo de menores. Puedes quejarte en persona o por escrito. La mayoría de los tribunales dice que eso también cubre una queja a tu propio jefe.",
      "Puede que esto no cubra decir que no a un turno, ni una queja sobre una regla del estado, como los descansos. Tu estado puede tener su propia protección, así que pregunta en la oficina laboral de tu estado.",
      "¿Te preocupa perder tu trabajo? Habla con un adulto de confianza o llama primero. Si las cosas empeoran después de quejarte, anota qué cambió y cuándo.",
    ],
    punishSources: [["Lo que un jefe no puede hacer (en inglés)", "rights"], ["Quejas en persona o por escrito (en inglés)", "retaliation"]],
    callTitle: "A quién llamar",
    call: "La División de Horas y Salarios de EE. UU. responde preguntas sobre horas y pago. Las quejas son confidenciales.",
    callState: "Para los descansos, o para las horas a los 16 o 17 años, empieza por la oficina laboral de tu estado.",
    callButton: "Llamar al 1-866-487-9243",
    complaint: "Cómo presentar una queja (en inglés)",
    stateOffice: "Buscar la oficina laboral de mi estado",
    togetherTitle: "Puedes ir con alguien",
    together: [
      ["Tu mamá, tu papá u otro adulto de confianza", "Puede leer tu mensaje antes, estar contigo cuando llames o acompañarte a hablar con tu jefe."],
      ["La oficina de la escuela que ve los permisos de trabajo", "Avísales si tus horas son demasiadas. No todos los estados usan permisos de trabajo, pero tu escuela te puede escuchar."],
      ["Un consejero de la escuela", "Es buena idea si la presión viene de tu casa o si tu familia necesita el dinero. Puede saber dónde encontrar ayuda."],
    ],
    caSheet: "Tu escuela debe darte una hoja con tus derechos laborales cuando firma tu permiso de trabajo.",
    caSource: "Código de Educación de California 49110.5 (en inglés)",
    familyTitle: "Cuando tu jefe es de tu familia",
    familyQ: "¿Tu jefe es tu mamá o tu papá, o es un negocio familiar?",
    yes: "Sí",
    no: "No",
    familyRules: "Algunas reglas son diferentes cuando tus padres son dueños de todo el negocio. Esta app revisa las reglas generales, así que llama para preguntar cuáles son para ti.",
    teenTitle: "Antes de tu turno",
    teen: [
      "Antes de empezar una tarea nueva, pídele a tu mamá o a tu papá que te enseñe a hacerla de forma segura.",
      "Si algo te parece peligroso, está bien parar y pedir ayuda.",
      "Si te cuesta hablar de seguridad con tu mamá o tu papá, ¿con qué otro adulto te sentirías a gusto hablando?",
    ],
    parentTitle: "Para padres",
    parent: "Dile a tu hijo o hija desde el principio que quieres que hable, aunque haya mucho trabajo, y decidan juntos a quién más puede acudir si algo le preocupa.",
    safetyNote: "Información general de seguridad en el trabajo.",
    research: "Basado en la investigación de Rabbani et al. (2025).",
  },
};
