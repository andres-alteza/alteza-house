import { KITCHEN_PLACEHOLDER } from "@/lib/contract-template"
import type { HouseInput } from "@/lib/types"

/**
 * Starting contract text and prices for the 12 rooms. After the seed runs, everything is edited in the app
 * (Casas and Habitaciones). No personal data here: this repo is public.
 */

// PENDING CONFIRMATION (Q2): the older Canapro contract said "5, 7 y 8".
const CANAPRO_ROOM_1_KITCHEN_ROOMS = "5, 6 y 8"

type SeedRoom = {
  number: number
  /** The room's contract that already exists in the app. */
  contractId: string
  defaultMonthlyPrice: number
  kitchenText: string
  description: string
}

type SeedHouse = {
  /** Finds the house by its name in the database. */
  nameMatch: RegExp
  fields: Omit<HouseInput, "name" | "address">
  rooms: SeedRoom[]
}

const kitchen1 = (rooms: string, stove: number, sharedWith: number) =>
  `el residente podrá hacer uso de la cocina N.º 1, y la cual compartirá con los residentes de las habitaciones N.º ${rooms}: Mesón en granito gris, 2 estufas, marca challenger de las cuales podrá usar la estufa número ${stove}, la cual será compartida a su vez con la residente de la habitación número ${sharedWith}.`

const kitchen2 = (rooms: string, stove: number, sharedWith: number) =>
  `el residente podrá hacer uso de la cocina N.º 2, la cual compartirá con los residentes de las habitaciones N.º ${rooms}: Mesón en baldosa color beige, 2 estufas marca challenger de 4 puestos, teniendo acceso a la estufa N.º ${stove}, la cual compartirá con la residente de la habitación N.º ${sharedWith}.`

const quinceDeMayoRoom = (floor: number) =>
  `Ubicada en el piso ${floor} del bien inmueble sujeto a arrendamiento, la cual cuenta con baño privado y dentro del estado y especificaciones de la habitación se cuenta con: Fachada (techo, pisos, y paredes), iluminación con 4 lámparas ahorradoras de luz amarilla incrustadas. Dos lámparas con luz de descanso incrustadas a la pared de color negro. Mesa de noche flotante en madera natural y manija de color negro. Tres tomas corriente con servicio de luz y dos encendedores color negro. Cortina pesada color beige con sistema black out, velo blanco, 2 alzapaños y 2 bastones. Closet con cuatro puertas, espacio para colgar y cajones. Puerta en madera natural y chapa en aluminio negro. Respecto al baño, cuenta con tres nichos para ubicar elementos de aseo, ducha eléctrica con dos perillas, agua fría y caliente y división en vidrio con puerta corrediza y apliques negros. Un encendedor, un toma corriente y una lámpara ahorradora de luz blanca. Lavamanos con grifería negra, porcelanato blanco, mueble color madera natural, y sanitario color blanco. Espejo, toallero para manos y toallero para cuerpo, porta papel higiénico, cesta de papeles color negro y cepillo para lavado de inodoro color blanco. Puerta en color madera natural y chapa en aluminio negra. Todo lo anterior se encuentra en perfecto estado y funcionamiento.`

export const SEED_HOUSES: SeedHouse[] = [
  {
    nameMatch: /15 de mayo|quince de mayo/i,
    fields: {
      neighborhood: "15 de mayo",
      city: "Tunja",
      servicesText:
        "Agua, Gas, Energía Eléctrica, Internet, Smart TV, Lavadora, Nevera y Horno Microondas",
      commonInventoryText:
        "El bien inmueble cuenta con las siguientes áreas comunes y dentro de los mismos, los siguientes elementos. Sala, a la cual tienen derecho todos los residentes: Cortinas pesadas con sistema black out color beige, velo blanco, 1 alzapaños y un bastón color blanco. Sofá gris con 3 cojines color naranja, mesa de centro color blanco, escritorio con puff, silla y tapete color gris. Smart TV con 2 controles, lámpara y florero negro decorativo. Una cocina integral, de mesón en granito negro, 2 estufas marca challenger de 4 puestos. En la estufa número 1, podrán cocinar las residentes de las habitaciones 1 y 2. En la estufa número 2, tendrán acceso las residentes de las habitaciones 3 y 4. Dos campanas extractoras marca challenger. Un lavaplatos, mueble blanco y mueble en madera natural empotrados los cuales tienen rotulados los espacios a utilizar. Nevera marca Haceb, comedor de cuatro puestos con mesa en madera, y cuatro sillas grises. Un horno microondas marca Haceb. Patio, al cual tienen derecho todos los residentes: Un lavadero empotrado en mueble blanco y una caneca para recolección de basuras color negro. Una lavadora marca LG a la cual tendrá derecho a su uso una vez a la semana y un mueble de cuatro espacios con llave en el cual pueden dejar sus elementos de aseo. Los pasillos, a los cuales tienen derecho todos los residentes: Paredes pintadas en color blanco, barandas color negro en aluminio y lámparas negras decorativas. Todo lo anterior, se entrega en perfecto estado y funcionamiento, esto constado por las dos partes.",
      commonInventoryItem2Text: "",
      prohibitCigaretteInClause15: true,
      guarantorUsesTenantName: false,
    },
    rooms: [
      {
        number: 1,
        contractId: "6a32dc7025ca61fd9ccca15a",
        defaultMonthlyPrice: 570000,
        kitchenText: "",
        description: quinceDeMayoRoom(2),
      },
      {
        number: 2,
        contractId: "6a32d9f8351d59fc84a479ce",
        defaultMonthlyPrice: 370000,
        kitchenText: "",
        description: quinceDeMayoRoom(2),
      },
      {
        number: 3,
        contractId: "6a32dda5621d67ae5ce452bd",
        defaultMonthlyPrice: 580000,
        kitchenText: "",
        description: quinceDeMayoRoom(2),
      },
      {
        number: 4,
        contractId: "6a60e2838e3b62103d611bfb",
        defaultMonthlyPrice: 600000,
        kitchenText: "",
        description: quinceDeMayoRoom(3),
      },
    ],
  },
  {
    nameMatch: /canapro/i,
    fields: {
      neighborhood: "Cristales",
      city: "Tunja",
      servicesText: "Agua, Gas, Energía Eléctrica, Internet, Lavadora, Nevera y Horno Microondas",
      commonInventoryText: `El bien inmueble cuenta con las siguientes áreas comunes y dentro de los mismos, los siguientes elementos. Sala, a la cual tienen derecho todos los residentes: Cortinas pesadas color beige oscuro, velo blanco, 2 margaritas, 2 alzapaños y 2 bastones. Sofá gris con 3 cojines, mesa de centro color blanco, 5 cuadros y un tapete. Espejo redondo con borde negro, y puff con 2 cojines. Dos cocinas, haciendo salvedad de que ${KITCHEN_PLACEHOLDER} Un lavaplatos, mueble blanco empotrado el cual tiene rotulados los espacios a utilizar y cuadro decorativo. Comedor, al cual tienen derecho todos los residentes: Nevera marca Haceb de 428 litros, barra estilo americano en madera, dos sillas blancas para el tipo de mesón anteriormente descrito y cuadro decorativo. Patio, al cual tienen derecho todos los residentes: 2 calentadores de agua a gas, uno de paso marca Bosch y otro de acumulación marca Mabe. Un horno microondas marca Haceb. Un lavadero empotrado en mueble blanco y dos canecas para recolección de basuras color negro. Una lavadora marca LG a la cual tendrá derecho a su uso una vez a la semana. Los pasillos, a los cuales tienen derecho todos los residentes: Paredes pintadas en color blanco, y barandas en madera. Todo lo anterior, se entrega en perfecto estado y funcionamiento, esto constado por las dos partes.`,
      commonInventoryItem2Text:
        "Bienes del inmueble como cortinas, paredes, pisos, baños, lavamanos; instrumentos de cocina como estufa, nevera, servicio eléctrico y demás se entregan en perfecto estado, esto constado por ambas partes.",
      prohibitCigaretteInClause15: false,
      guarantorUsesTenantName: true,
    },
    rooms: [
      {
        number: 1,
        contractId: "6a31609a2da20c937bc8e40d",
        defaultMonthlyPrice: 415000,
        kitchenText: kitchen2(CANAPRO_ROOM_1_KITCHEN_ROOMS, 3, 5),
        description:
          "Ubicada en el piso 0 del bien inmueble sujeto a arrendamiento, la cual cuenta con baño privado y dentro del estado y especificaciones de la habitación se cuenta con: Fachada (techo, pisos, y paredes), iluminación con una lámpara ahorradora de luz blanca incrustada en un rosetón de yeso, un toma corriente con servicio de luz y un encendedor. Cortina pesada color beige oscuro, velo blanco, 2 margaritas, 2 alzapaños y 2 bastones. Closet con dos puertas, espacio para colgar y cajones. Puerta en madera y chapa bola metálica plateada. Dentro de esta habitación se encuentra un repetidor para tener mejor cobertura del internet, el cual se recomienda no desenchufar, ya que puede interrumpir la conexión. Respecto al baño, cuenta con jabonera, ducha a gas, dos perillas, agua fría y caliente y división en acrílico con puerta corrediza. Un encendedor, un toma corriente y una lámpara ahorradora de luz blanca. Lavamanos, y sanitario color blanco. Espejo, toallero, porta papel higiénico, cesta de papeles y cepillo para lavado de inodoro color blanco. Puerta en madera y chapa bola metálica plateada. Todo lo anterior se encuentra en perfecto estado y funcionamiento.",
      },
      {
        number: 2,
        contractId: "6a3082eb4aabbc2011c66f80",
        defaultMonthlyPrice: 355000,
        kitchenText: kitchen1("3, 4 y 7", 1, 3),
        description:
          "Amoblada y ubicada en el piso 1 del bien inmueble sujeto a arrendamiento, la cual no cuenta con baño privado, por lo tanto, deberá compartir este servicio con la habitación número 3 y dentro de las especificaciones se hace la constancia de contar con: Fachada (techo, pisos, y paredes), iluminación con un bombillo ahorrador de luz blanca, un toma corriente con servicio de luz y un encendedor. Cortina pesada color beige oscuro, velo blanco, 2 margaritas, 2 alzapaños y 1 bastón. Dos closets color blanco, uno flotante que se encuentra sobre la cabecera de la cama y otro a la entrada de la habitación. Puerta en madera y chapa bola metálica plateada. Como se mencionaba, esta habitación se encuentra amoblada y consta de una base cama de 1 metro, colchón semi-ortopédico, edredón color beige con blanco, una almohada, dos cojines de decoración para la misma y una mesa flotante, todo en perfecto estado. El baño a compartir cuenta con las siguientes especificaciones: jabonera, ducha a gas, dos perillas, agua fría y caliente. División en acrílico con puerta corrediza y un encendedor. Lavamanos color beige, y sanitario color blanco. Espejo, toallero, porta papel higiénico, cesta de papeles y cepillo para lavado de inodoro color blanco. Puerta en madera, y chapa con pomo en madera. Todo lo anterior se encuentra en perfecto estado y funcionamiento. Dos muebles tipo cajoneras y en perfecto estado.",
      },
      {
        number: 3,
        contractId: "6a30b8743f1bcfdc0bf2955a",
        defaultMonthlyPrice: 365000,
        kitchenText: kitchen1("2, 4 y 7", 1, 2),
        description:
          "Ubicada en el piso 1 del bien inmueble sujeto a arrendamiento, la cual no cuenta con baño privado, por lo tanto, deberá compartir este servicio con la habitación número 2 y dentro de las especificaciones se hace la constancia de contar con: Fachada (techo, pisos, y paredes), iluminación con un bombillo ahorrador de luz blanca, incrustado en un rosetón de yeso blanco, un toma corriente con servicio de luz y un encendedor. Cortina pesada color beige oscuro, velo blanco, margaritas, alzapaños y 2 bastones. Closet doble, con espacio para colgar y cajones. Puerta en madera y chapa con pomo en madera. El baño a compartir cuenta con las siguientes especificaciones: jabonera, ducha a gas, dos perillas, agua fría y caliente. División en acrílico con puerta corrediza y un encendedor. Lavamanos color beige, y sanitario color blanco, espejo, toallero, porta papel higiénico, cesta de papeles y cepillo para lavado de inodoro color blanco. Puerta en madera, y chapa con pomo en madera. Todo lo anterior se encuentra en perfecto estado y funcionamiento. Se hace mención de que la presente habitación cuenta con dos armarios de madera en perfecto estado, con un espacio bastante amplio.",
      },
      {
        number: 4,
        contractId: "6a30bbb4be92994317bc7302",
        defaultMonthlyPrice: 385000,
        kitchenText: kitchen1("2, 3 y 7", 2, 7),
        description:
          "Ubicada en el piso 2 del bien inmueble sujeto a arrendamiento, la cual cuenta con baño exclusivo para la residente, es decir, no deberá compartirlo con ninguna otra persona, el cual se encuentra en la parte de afuera. Dentro de las especificaciones de la habitación se hace la constancia de contar con: Fachada (techo, pisos, y paredes), iluminación con un bombillo ahorrador de luz blanca sobrepuesta en techo de madera, 2 tomas corriente con servicio de luz y un encendedor. Cortina pesada color beige oscuro, velo blanco, margaritas, alzapaños y 2 bastones. Closet con 6 puertas, con espacio para colgar y cajones. Puerta en madera y chapa con pomo en madera. En cuanto al baño exclusivo para esta habitación, este cuenta con las siguientes especificaciones: jabonera, dos toalleros para manos y uno para toalla de cuerpo, ducha a gas con dos perillas para agua fría y caliente. División en acrílico con puerta corrediza y un encendedor. Lavamanos color beige, y sanitario color blanco, espejo, toallero, porta papel higiénico, cesta de papeles y cepillo para lavado de inodoro color blanco. Puerta en madera, y chapa con pomo en madera. Todo lo anterior se encuentra en perfecto estado y funcionamiento.",
      },
      {
        number: 5,
        contractId: "6a30bf800fd89369778f0d33",
        defaultMonthlyPrice: 415000,
        kitchenText: kitchen2("1, 6 y 8", 3, 1),
        description:
          "Ubicada en el piso 3 del bien inmueble sujeto a arrendamiento, la cual cuenta con baño privado y dentro del estado y especificaciones de la habitación se cuenta con: Fachada (techo, pisos, y paredes), iluminación con bombillo ahorrador de luz blanca sobrepuesta en techo de madera, un toma corriente con servicio de luz y un encendedor. Cortina pesada color beige oscuro, velo blanco, margaritas, alzapaños y dos bastones. Closet con 6 puertas, espacio para colgar y cajones. Puerta en madera y chapa con pomo en madera. Baño privado que cuenta con jabonera, ducha a gas, dos perillas, agua fría y caliente. División en acrílico con puerta corrediza, y un encendedor. Lavamanos color beige, y sanitario color blanco, espejo, toallero, porta papel higiénico, cesta de papeles y cepillo para lavado de inodoro color blanco. Puerta en madera, y chapa con pomo en madera. Todo lo anterior se encuentra en perfecto estado y funcionamiento.",
      },
      {
        number: 6,
        contractId: "6a4578ff5f167aa60a3cdd59",
        defaultMonthlyPrice: 390000,
        kitchenText: kitchen2("1, 5 y 8", 4, 8),
        description:
          "Ubicada en el piso 3 del bien inmueble sujeto a arrendamiento, la cual cuenta con baño exclusivo para la residente, es decir, no deberá compartirlo con ninguna otra persona, y el cual se encuentra en la parte de afuera. Dentro de las especificaciones de la habitación se hace la constancia de contar con: Fachada (techo, pisos, y paredes), iluminación con bombillo ahorrador de luz blanca sobrepuesta en techo de madera, 2 tomas corriente con servicio de luz y un encendedor. Cortina pesada color beige oscuro, velo blanco, margaritas, alzapaños y 2 bastones. Closet con 6 puertas, con espacio para colgar y cajones. Puerta en madera y chapa con pomo en madera. En cuanto al baño exclusivo para esta habitación, este cuenta con las siguientes especificaciones: jabonera, un toallero para manos, ducha a gas con dos perillas para agua fría y caliente. División en acrílico con puerta corrediza, un encendedor, un toma corriente y un bombillo ahorrador de luz blanca. Lavamanos, y sanitario color blanco. Espejo, toallero, porta papel higiénico, cesta de papeles y cepillo para lavado de inodoro color blanco. Puerta en madera y chapa bola metálica plateada. Todo lo anterior se encuentra en perfecto estado y funcionamiento.",
      },
      {
        number: 7,
        contractId: "6a3c384dff44e794ee201aa1",
        defaultMonthlyPrice: 395000,
        kitchenText: kitchen1("2, 3 y 4", 2, 4),
        description:
          "Ubicada en el piso 3 del bien inmueble sujeto a arrendamiento, la cual cuenta con baño exclusivo para la residente, es decir, no deberá compartirlo con ninguna otra persona, y el cual se encuentra en la parte de afuera. Dentro de las especificaciones de la habitación se hace la constancia de contar con: Fachada (techo, pisos, y paredes), iluminación con un bombillo ahorrador de luz blanca, incrustado en un rosetón de yeso blanco, 2 tomas corriente con servicio de luz y un encendedor. Cortina pesada color beige oscuro, velo blanco, margaritas, alzapaños y 2 bastones. Closet con 6 puertas, con espacio para colgar y cajones. Dentro de esta habitación se encuentra un repetidor para tener mejor cobertura del internet, el cual se recomienda no desenchufar, ya que puede interrumpir la conexión. Puerta en madera y chapa con pomo en madera. En cuanto al baño exclusivo para esta habitación, este cuenta con las siguientes especificaciones: jabonera, un toallero para manos, ducha a gas con dos perillas para agua fría y caliente. División en acrílico con puerta corrediza, un encendedor y un toma corriente. Lavamanos y sanitario color blanco, espejo y porta papel higiénico. Puerta en madera y chapa bola metálica plateada. Todo lo anterior se encuentra en perfecto estado al igual que el servicio de agua correspondiente.",
      },
      {
        number: 8,
        contractId: "6a6cb2dc5d8f7ceb3bb633ba",
        defaultMonthlyPrice: 430000,
        kitchenText: kitchen2("1, 5 y 6", 4, 6),
        description:
          "Ubicada en el piso 4 del bien inmueble sujeto a arrendamiento, la cual cuenta con baño privado y dentro del estado y especificaciones de la habitación se cuenta con: Fachada (techo, pisos, y paredes), iluminación con un bombillo ahorrador de luz blanca sobrepuesta en techo de madera, un toma corriente con servicio de luz y un encendedor. Dos tipos de cortina, una pesada color beige oscuro, velo blanco, margaritas y alzapaños. Otras 2 cortinas tipo blackout con cadena continua. Closet con dos puertas, espacio para colgar y cajones. Puerta en madera y chapa con pomo en madera. Baño privado que cuenta con jabonera, ducha a gas, dos perillas, agua fría y caliente. División en acrílico con puerta corrediza, un encendedor y un toma corriente. Lavamanos, y sanitario color blanco. Espejo, toallero y porta papel higiénico. Puerta en madera y chapa bola metálica plateada. Todo lo anterior se encuentra en perfecto estado al igual que el servicio de agua correspondiente.",
      },
    ],
  },
]
