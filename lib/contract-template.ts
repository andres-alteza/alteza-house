import { contractDuration } from "@/lib/contract-helpers"
import { formatLegalIdNumber, idTypeLegalName } from "@/lib/id-types"
import { formatLegalDate, formatPesos, pesosInWords } from "@/lib/spanish-number-words"
import type { House, Room, Settings, Tenant } from "@/lib/types"

export const KITCHEN_PLACEHOLDER = "{{room_kitchen_text}}"

export type ContractTerms = {
  startDate: string
  endDate: string
  monthlyPrice: number
  signingDate: string
}

export type ContractPdfData = {
  settings: Settings
  house: House
  room: Room
  /** The person who signs is the guardian saved on the tenant. */
  tenant: Tenant
  terms: ContractTerms
}

export type ContractRow = [label: string, value: string]

export type ContractBlock =
  | { kind: "title" | "section" | "heading" | "text"; text: string }
  | { kind: "item"; marker: string; text: string }
  | { kind: "table"; title?: string; rows: ContractRow[] }
  | { kind: "signatures"; landlord: ContractRow[]; signer: ContractRow[]; landlordCaption: string[]; signerCaption: string[] }

const CLAUSE_ORDINALS = [
  "PRIMERA", "SEGUNDA", "TERCERA", "CUARTA", "QUINTA", "SEXTA", "SÉPTIMA", "OCTAVA", "NOVENA", "DÉCIMA",
  "DÉCIMA PRIMERA", "DÉCIMA SEGUNDA", "DÉCIMA TERCERA", "DÉCIMA CUARTA", "DÉCIMA QUINTA", "DÉCIMA SEXTA",
  "DÉCIMA SÉPTIMA",
]

const text = (value: string): ContractBlock => ({ kind: "text", text: value })
const heading = (value: string): ContractBlock => ({ kind: "heading", text: value })
const numbered = (items: string[]): ContractBlock[] =>
  items.map((item, index) => ({ kind: "item", marker: `${index + 1}.`, text: item }))

/** The legal text of every contract, in order. Only the data changes between houses and rooms. */
export function buildContractBlocks({ settings, house, room, tenant, terms }: ContractPdfData): ContractBlock[] {
  const signerName = tenant.parentName
  const signerId = formatLegalIdNumber(tenant.guardianTypeId, tenant.guardianIdNumber)
  const signerIdType = idTypeLegalName(tenant.guardianTypeId)
  const words = `${pesosInWords(terms.monthlyPrice)} moneda corriente`
  const priceWords = words[0].toUpperCase() + words.slice(1)
  const price = formatPesos(terms.monthlyPrice)
  const duration = contractDuration(terms.startDate, terms.endDate)
  const startDate = formatLegalDate(terms.startDate)
  const endDate = formatLegalDate(terms.endDate)
  const landlordId = formatLegalIdNumber("CC", settings.legalRepresentativeId)

  const propertyRows: ContractRow[] = [
    ["Dirección del inmueble", house.address],
    ["Barrio", house.neighborhood],
    ["Ciudad", house.city],
    ["El inmueble se encuentra sometido a propiedad horizontal", "No"],
    ["El inmueble cuenta con disponibilidad de los siguientes servicios", house.servicesText],
  ]
  const paymentRows: ContractRow[] = [
    ["El giro a nombre de", settings.companyName],
    ["NIT", settings.companyNit],
    ["Tipo de cuenta", settings.bankAccountType],
    ["Número de cuenta", settings.bankAccountNumber],
    ["Banco", settings.bankName],
  ]

  let clauseIndex = 0
  const clause = (name: string) => heading(`${CLAUSE_ORDINALS[clauseIndex++]}. ${name}`)

  return [
    { kind: "title", text: `CONTRATO DE ARRENDAMIENTO DE VIVIENDA URBANA HABITACIÓN N°${room.number}` },
    {
      kind: "table",
      title: "DATOS DE LAS PARTES",
      rows: [
        ["Nombre del arrendador", settings.companyName],
        ["NIT del arrendador", settings.companyNit],
        ["Nombre del representante legal del arrendador", settings.legalRepresentativeName],
        ["Cédula del representante legal del arrendador", landlordId],
        ["Nombre del arrendatario", signerName],
        ["Identificación del arrendatario", signerId],
      ],
    },
    { kind: "table", title: "DATOS DEL INMUEBLE", rows: propertyRows },
    {
      kind: "table",
      title: "VALOR",
      rows: [
        ["Valor del canon en letras", priceWords],
        ["Valor del canon en números", price],
      ],
    },
    {
      kind: "table",
      title: "TÉRMINOS DEL CONTRATO",
      rows: [
        ["Duración del contrato", duration],
        ["Fecha de inicio del contrato", startDate],
        ["Fecha de terminación del contrato", endDate],
      ],
    },
    { kind: "table", title: "PAGO", rows: paymentRows },

    { kind: "section", text: "CONDICIONES GENERALES" },
    text(
      `Los celebrantes, por una parte, el señor ${settings.legalRepresentativeName.toUpperCase()}, identificado con Cédula de Ciudadanía No. ${landlordId} de ${settings.legalRepresentativeIdIssuePlace}, con domicilio principal en la ciudad de ${settings.legalRepresentativeCity}, Representante Legal de ${settings.companyName}, quien para todos los efectos de este contrato se denominará en adelante EL ARRENDADOR, y de otra parte el señor(a) ${signerName}, identificado(a) con la ${signerIdType} No. ${signerId} de ${tenant.guardianIdIssuePlace}, quien para todos los efectos de este contrato se denominará EL ARRENDATARIO, han convenido celebrar el presente CONTRATO DE ARRENDAMIENTO DE LA HABITACIÓN N°${room.number} y el respectivo goce, disfrute y cuidado de la misma, ubicada en la ${house.address}, barrio ${house.neighborhood}, que se regirá por lo establecido en el Código Civil Colombiano, sus normas concordantes y las siguientes cláusulas:`
    ),

    clause("OBJETO"),
    text(
      "Mediante el presente contrato EL ARRENDADOR concede al ARRENDATARIO el goce del inmueble, obligándose éste a pagar a aquel un canon de arrendamiento y a destinarlo exclusivamente para VIVIENDA de él en calidad de estudiante universitario. El presente contrato se regirá en todas sus partes por las cláusulas aquí consignadas, así como por los términos de la Ley 820 de 2003 y demás normas concordantes vigentes."
    ),

    clause("IDENTIFICACIÓN DEL INMUEBLE"),
    text("El presente contrato recae sobre el siguiente inmueble:"),
    { kind: "table", rows: propertyRows },

    clause("PRECIO Y FORMA DE PAGO"),
    text(
      `El valor mensual del canon por concepto de arrendamiento objeto de este contrato, es la suma de ${priceWords} (${price}), que EL ARRENDATARIO se obliga a pagar al ARRENDADOR en su totalidad de la siguiente manera: El pago se debe realizar mes adelantado entre las fechas del 1 al 5 de cada mes.`
    ),
    text("PARÁGRAFO PRIMERO: Los pagos aquí previstos se realizarán en la siguiente cuenta:"),
    { kind: "table", rows: paymentRows },
    text(
      "PARÁGRAFO SEGUNDO: En caso de mora o retardo en el pago del precio del arrendamiento, de acuerdo con lo previsto en la presente cláusula, EL ARRENDADOR podrá dar por terminado unilateralmente con justa causa el presente contrato y exigir la entrega inmediata del inmueble, para lo cual el ARRENDATARIO renuncia expresamente a los requerimientos privados y judiciales previstos en la Ley (Artículos 1594 y 2007 del Código Civil)."
    ),

    clause("DESTINACIÓN DEL INMUEBLE"),
    text(
      "El ARRENDADOR, mediante el presente contrato se obliga a conceder al ARRENDATARIO el uso y goce del bien inmueble descrito destinado a vivienda, junto con los demás elementos que figuran en el inventario que para todos los efectos legales hacen parte del presente contrato."
    ),

    clause("SERVICIOS PÚBLICOS"),
    text(
      "A partir del momento en que el inmueble arrendado sea entregado al ARRENDATARIO y hasta la fecha de su entrega al ARRENDADOR, serán a cargo del ARRENDADOR el pago de los servicios públicos con los que cuenta el inmueble, de acuerdo a las respectivas facturas. Lo anterior no es óbice a que el ARRENDATARIO haga una correcta administración de los servicios teniendo en cuenta el respectivo ahorro de los mismos."
    ),

    clause("VIGENCIA"),
    text(`La vigencia del presente contrato será de ${duration} contados a partir del ${startDate}.`),
    text(
      `PARÁGRAFO: Las partes acuerdan que el término del contrato de arrendamiento NO se prorrogará automáticamente y su vigencia terminará el día ${endDate}.`
    ),

    clause("OBLIGACIONES DEL ARRENDATARIO"),
    ...numbered([
      "Pagar el precio del arrendamiento dentro del plazo estipulado en este contrato a nombre del ARRENDADOR, de acuerdo con lo estipulado en el presente contrato en la CLÁUSULA TERCERA.",
      "Gozar del inmueble según los términos de este contrato.",
      "Velar por la conservación del inmueble y las cosas recibidas en arrendamiento. En caso de daños o deterioros distintos a los derivados del uso normal o de la acción del tiempo, que fueren imputables al mal uso del inmueble, o a su propia culpa, EL ARRENDATARIO deberá efectuar oportunamente y por su cuenta las reparaciones o sustituciones necesarias.\na. Se hace la aclaración a que llegado el caso se presente algún daño de algún mueble en la habitación o en el inmueble sujeto a arrendamiento, la reparación debe ser por el mismo valor o el mismo mueble el cual estuvo sujeto a daño.",
      "Restituir el inmueble a la terminación del contrato en el estado en que le fue entregado, salvo el deterioro natural causado por el tiempo y el uso legítimo, poniéndolo a disposición del ARRENDADOR.",
      "Cumplir con el aseo del respectivo inmueble para conservar el buen estado en el que será entregado.",
    ]),

    clause("OBLIGACIONES DEL ARRENDADOR"),
    ...numbered([
      "Entregar al ARRENDATARIO en la fecha convenida, o en el momento de la celebración del contrato, el inmueble dado en arrendamiento en buen estado de servicios, seguridad y sanidad, y poner a su disposición los servicios públicos.",
      "Mantener en el inmueble los servicios públicos y demás cosas o elementos determinados en el inventario, en buen estado de servir para el cumplimiento del objeto de este contrato. Entregar con el inmueble los servicios, cosas o usos conexos para el fin convenido.",
      "Suministrar al ARRENDATARIO copia del presente contrato con firmas originales, en un plazo máximo de diez (10) días, contados a partir de la suscripción del mismo.",
      "Hacer las reparaciones necesarias del bien objeto del arriendo, y las locativas solo cuando éstas provengan de fuerza mayor o caso fortuito, o se deriven de la mala calidad de la vivienda o de los materiales utilizados en el inmueble arrendado.",
      "Las demás obligaciones consagradas para los arrendadores en el Capítulo II, Título XXVI, Libro IV del Código Civil Colombiano.",
    ]),

    clause("RECIBO Y ESTADO"),
    text(
      "El ARRENDATARIO declara que ha recibido el inmueble objeto de este contrato en buen estado de servicio y presentación, conforme al inventario que suscribe por separado y que se considera incorporado a este documento; que se obliga a cuidarlo, conservarlo y mantenerlo y, que en el mismo estado lo restituirá al ARRENDADOR."
    ),
    text(
      "PARÁGRAFO: Los daños al inmueble derivados del mal trato o descuido que deterioren en forma inusual la calidad del inmueble por parte del ARRENDATARIO, durante su tenencia, serán de su cargo y el ARRENDADOR estará facultado para hacerlos por su cuenta así el valor de la reparación sea superior al daño mencionado y posteriormente reclamar su valor hasta por el monto de un canon mensual al ARRENDATARIO."
    ),

    heading("NOTA DE INVENTARIO"),
    text(
      "Se hace la constancia del estado en el que se entregan los bienes dentro del contrato de arrendamiento:"
    ),
    ...numbered(
      [
        house.commonInventoryText.replaceAll(KITCHEN_PLACEHOLDER, () => room.kitchenText),
        house.commonInventoryItem2Text,
      ].filter(Boolean)
    ),

    heading("UBICACIÓN Y ESPECIFICACIONES DE LA HABITACIÓN ARRENDADA"),
    text(
      `Se hace constancia de la ubicación, estado y recibo de la habitación número ${room.number} de la cual se hará uso en el presente contrato.`
    ),
    text(`Habitación ${room.number}: ${room.description}`),

    clause("REPARACIONES Y MEJORAS"),
    text(
      "Las reparaciones, variaciones y reformas efectuadas por el ARRENDATARIO al inmueble, serán por cuenta de éste, y requerirán previa autorización escrita del ARRENDADOR para desarrollarlas, entendiendo que de cualquier forma aquellas accederán al inmueble, sin lugar a indemnización para quien las efectuó."
    ),

    clause("SUBARRIENDO Y CESIÓN"),
    text(
      "El ARRENDATARIO no está facultado para ceder el arriendo NI SUBARRENDAR, a menos que medie autorización previa y escrita del ARRENDADOR. En caso de contravención, el ARRENDADOR podrá dar por terminado el contrato de arrendamiento y exigir la entrega del inmueble."
    ),

    clause("EXENCIÓN DE RESPONSABILIDAD"),
    text(
      "El ARRENDADOR no asume responsabilidad alguna por los daños o perjuicios que el ARRENDATARIO pueda sufrir por causas atribuibles a terceros o a otros arrendatarios de partes del mismo inmueble, o la culpa leve del ARRENDADOR o de otros arrendatarios o de sus empleados o dependientes, ni por robos, hurtos, ni por siniestros causados por incendio, inundación o terrorismo. Serán de cargo del ARRENDATARIO las medidas, dirección y manejo tomadas para la seguridad del bien."
    ),
    text(
      "Así mismo se hace mención que EL ARRENDADOR se encuentra exento de temas relacionados con uso, tráfico y porte de estupefacientes, venta de bebidas alcohólicas o porte de armas y demás delitos por los cuales se pueda instaurar una acción penal en su contra."
    ),
    text(
      "Por lo mismo EL ARRENDATARIO no se hará responsable del consumo y/o almacenamiento de bebidas alcohólicas o del tráfico, fabricación o porte de estupefacientes, delito que se encuentra mencionado en el artículo 376 del código penal."
    ),

    clause("ABANDONO DEL INMUEBLE"),
    text(
      "En caso de abandono del inmueble, se procederá de acuerdo a lo señalado en los artículos 35 y 36 de la Ley 820 de 2003 y las demás normas que regulen la materia."
    ),

    clause("CAUSALES DE TERMINACIÓN POR PARTE DEL ARRENDADOR"),
    text(
      "Son causales para que el arrendador pueda pedir unilateralmente la terminación del contrato, las siguientes:"
    ),
    ...numbered([
      "La no cancelación por parte del arrendatario del precio del canon de arrendamiento, dentro del término estipulado en el contrato.",
      "El subarriendo total o parcial del inmueble, la cesión del contrato o del goce del inmueble o el cambio de destinación del mismo por parte del arrendatario, sin expresa autorización del arrendador.",
      "La primera incursión del ARRENDATARIO en actuaciones que afecten la tranquilidad ciudadana de los vecinos, o la destinación del inmueble para actos delictivos o que impliquen contravención, debidamente comprobados ante la autoridad policiva.",
      "La realización de mejoras, cambios o ampliaciones del inmueble, sin expresa autorización del arrendador o la destrucción total o parcial del inmueble o área arrendada por parte del ARRENDATARIO.",
      "Como ya se mencionó en el punto 3 de la presente causal, se hace nuevamente claridad a la prohibición total y expresa de comportamientos que afecten la tranquilidad y el uso del espacio.",
      `Prohibición clara del uso de bebidas alcohólicas${house.prohibitCigaretteInClause15 ? ", cigarrillo" : ""} y/o estupefacientes dentro de la casa sujeta al presente contrato. El ARRENDADOR podrá dar por terminado unilateralmente el contrato de arrendamiento de conformidad con la normatividad vigente.`,
    ]),
    heading("PROHIBICIONES QUE DAN LUGAR A TERMINACIÓN UNILATERAL DEL CONTRATO"),
    ...numbered([
      "No se aceptará la tenencia de mascotas de ningún tipo dentro del inmueble sujeto al contrato.",
      "No se permitirá el ingreso de personas externas al arrendatario en el presente inmueble.",
      "No se aceptará ninguna actuación que afecte la tranquilidad y/o ruidos altos luego de las 10:00 pm.",
      "Prohibición de fumar tabaco o cualquier sustancia psicoactiva.",
    ]),
    text(
      "NOTA 1: Se hace una claridad especial a que el bien sujeto a arrendamiento cuenta con dos cámaras en la entrada por temas de seguridad, así como la claridad de que el ARRENDADOR podrá hacer uso de ellas."
    ),
    text(
      "NOTA 2: El ARRENDADOR tendrá derecho a la permanencia de un familiar únicamente con previa autorización por parte del ARRENDATARIO y su estancia no debe superar los 2 días."
    ),

    clause("TERMINACIÓN POR PARTE DEL ARRENDATARIO"),
    text(
      "Son causales para que el ARRENDATARIO pueda pedir unilateralmente la terminación del contrato, las siguientes:"
    ),
    ...numbered([
      "La suspensión de la prestación de los servicios públicos al inmueble, por acción premeditada del ARRENDADOR o porque incurra en mora en pagos que estuvieren a su cargo. En estos casos el ARRENDATARIO podrá optar por asumir el costo del restablecimiento del servicio y descontarlo de los pagos que le corresponda hacer como ARRENDATARIO.",
      "La primera incursión del ARRENDADOR en procederes que afecten gravemente el disfrute cabal por el ARRENDATARIO del inmueble arrendado, debidamente comprobada ante la autoridad policiva.",
      "El desconocimiento por parte del ARRENDADOR de derechos reconocidos al ARRENDATARIO por la Ley o contractualmente.",
    ]),

    clause("TERMINACIÓN POR MUTUO ACUERDO"),
    text(
      "Las partes podrán dar por terminado de mutuo acuerdo en cualquier tiempo este contrato sin que se ocasione pago de indemnización alguna."
    ),

    clause("SUSPENSIÓN DEL CONTRATO"),
    text(
      "Las partes acuerdan que en cualquier momento podrán suspender el contrato, buscando que no se generen perjuicios económicos a las partes."
    ),
    text(
      "Para efectos de recibir notificaciones judiciales y extrajudiciales, las partes en cumplimiento del Art. 12 de la Ley 820 de 2003, a continuación, y al suscribir este contrato indican sus respectivas direcciones."
    ),
    text(
      `Para constancia se firma por las partes, quienes declaran que han recibido copia del presente contrato, a los ${formatLegalDate(terms.signingDate)}.`
    ),
    text(
      `PARÁGRAFO: En lo referente al fiador, únicamente se aceptará al ${house.guarantorUsesTenantName ? `padre o madre de ${tenant.name}` : "padre, madre o tutor del residente"}.`
    ),
    {
      kind: "signatures",
      landlord: [
        ["Nombre", settings.companyName],
        ["NIT", settings.companyNit],
        ["Representante legal", settings.legalRepresentativeName],
        ["C.C. No.", landlordId],
        ["Dir. Notificación", settings.legalRepresentativeAddress],
        ["Ciudad", settings.legalRepresentativeCity],
        ["Celular", settings.legalRepresentativePhone],
        ["E-Mail", settings.legalRepresentativeEmail],
      ],
      landlordCaption: ["Firma Representante legal", `C.C. ${landlordId}`],
      signer: [
        ["Nombre", signerName],
        [`${signerIdType} No.`, signerId],
        ["Dir. Notificación", tenant.parentAddress],
        ["Ciudad", tenant.guardianCity ?? ""],
        ["Celular", tenant.parentPhone],
        ["E-Mail", tenant.guardianEmail || tenant.email],
      ],
      signerCaption: ["Firma arrendatario", `${signerIdType} ${signerId}`],
    },
  ]
}
