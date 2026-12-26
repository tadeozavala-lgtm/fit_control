/**
 * Alternativas cuando la máquina está ocupada.
 *
 * El catálogo viene de free-exercise-db (dominio público) filtrado y traducido
 * en tiempo de build; ver scripts/importar-catalogo.js.
 *
 * La sustitución conserva la prescripción del hueco de la rutina (series, reps,
 * tempo, descanso) pero el registro se guarda bajo el id del ejercicio
 * sustituto, para que su historial no se mezcle con el del original.
 */

import { GRUPOS } from "./volumen.js";

/**
 * Familias de equipo, agrupadas como se piensan de pie en el gimnasio.
 *
 * A nadie le importa si es polea o máquina: lo que importa es si hay que
 * cargar discos, agarrar un par de mancuernas o sentarse en un aparato. La
 * kettlebell va con las mancuernas porque se usa igual, de una en una.
 */
export const FAMILIAS = {
  maquina: { id: "maquina", nombre: "En máquina", corto: "máquina", equipos: ["máquina", "polea"] },
  mancuerna: { id: "mancuerna", nombre: "Con mancuernas", corto: "mancuernas", equipos: ["mancuerna", "kettlebell"] },
  barra: { id: "barra", nombre: "Con barra", corto: "barra", equipos: ["barra"] },
  corporal: { id: "corporal", nombre: "Peso corporal", corto: "peso corporal", equipos: ["peso corporal"] }
};

/** La familia a la que pertenece un equipo. */
export function familiaDe(equipo) {
  const f = Object.values(FAMILIAS).find((x) => x.equipos.includes(equipo));
  return f ? f.id : null;
}

/** Normaliza para comparar nombres sin acentos ni mayúsculas. */
export function normalizar(texto) {
  return String(texto)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9 ]/g, "")
    .trim();
}

/**
 * Puntúa qué tan buena es una alternativa para un ejercicio dado.
 *
 * El criterio no es "lo más parecido posible": si el banco está ocupado, otra
 * variante con banco no sirve de nada. Por eso cambiar de equipo SUMA.
 */
export function puntuar(ejercicio, candidato) {
  if (candidato.grupo !== ejercicio.grupo) return -1;

  let puntos = 0;

  // El patrón pesa más que todo lo demás: un remo y un jalón trabajan la misma
  // espalda, pero si lo que está ocupado es el banco de remo, otro movimiento
  // horizontal sustituye mejor que uno vertical.
  if (candidato.patron && ejercicio.patron) {
    puntos += candidato.patron === ejercicio.patron ? 5 : -2;
  }

  if (candidato.mecanica && ejercicio.mecanica && candidato.mecanica === ejercicio.mecanica) puntos += 3;
  if (candidato.fuerza && ejercicio.fuerza && candidato.fuerza === ejercicio.fuerza) puntos += 2;
  if (candidato.equipo !== ejercicio.equipo) puntos += 2;

  // Si el original lleva carga externa, el peso corporal es el último recurso:
  // unas lagartijas no sustituyen una banca de 60 kg.
  if (ejercicio.equipo !== "peso corporal" && candidato.equipo === "peso corporal") puntos -= 1;

  puntos += coincidenciaMuscular(ejercicio, candidato).puntos;

  return puntos;
}

/**
 * Qué tanto el candidato entrena los mismos músculos que el original.
 *
 * El grupo principal ya es requisito, así que lo que se mide aquí son los de
 * apoyo, y se mide en los tres sentidos: los que comparten suman, los que el
 * original trabaja y el candidato no restan (se pierde parte del estímulo), y
 * los que el candidato añade también restan un poco, porque reparten el
 * esfuerzo hacia otro lado y cambian el conteo de volumen de la semana.
 *
 * Un remo con barra y un remo en polea trabajan espalda y bíceps: coinciden.
 * Un pullover trabaja la espalda sola: sustituye peor aunque sea el mismo
 * grupo, porque el bíceps se queda sin su parte.
 */
export function coincidenciaMuscular(ejercicio, candidato) {
  const propios = new Set(ejercicio.secundarios || []);
  const suyos = new Set(candidato.secundarios || []);

  const compartidos = [...propios].filter((g) => suyos.has(g));
  const faltan = [...propios].filter((g) => !suyos.has(g));
  const extra = [...suyos].filter((g) => !propios.has(g));

  return {
    compartidos,
    faltan,
    extra,
    puntos: compartidos.length * 1.5 - faltan.length * 0.5 - extra.length * 0.5
  };
}

/**
 * Alternativas ordenadas de mejor a peor.
 * @param {object} ejercicio  entrada de rutina.json (necesita `grupo`)
 * @param {object} catalogo   catalogo.json
 * @param {{limite?:number, equipoExcluido?:string}} opciones
 */
export function alternativas(ejercicio, catalogo, opciones = {}) {
  const { limite = 8, equipoExcluido } = opciones;
  const propio = normalizar(ejercicio.nombre);

  return (catalogo.ejercicios || [])
    .filter((c) => {
      if (normalizar(c.nombre) === propio) return false;
      if (equipoExcluido && c.equipo === equipoExcluido) return false;
      return c.grupo === ejercicio.grupo;
    })
    .map((c) => ({ ...c, puntos: puntuar(ejercicio, c) }))
    .filter((c) => c.puntos >= 0)
    .sort((a, b) => b.puntos - a.puntos || a.nombre.localeCompare(b.nombre))
    .slice(0, limite);
}

/**
 * La mejor alternativa de cada familia de equipo, con el porqué.
 *
 * Es la respuesta a la pregunta que uno se hace de verdad frente a una máquina
 * ocupada: "¿y esto con qué lo saco, con mancuernas o en otro aparato?". La
 * lista completa ya está ordenada por puntaje, pero las ocho opciones de arriba
 * pueden ser todas de polea y no decir nada de la mancuerna.
 *
 * Por defecto deja fuera la familia del propio ejercicio: si la banca de barra
 * está ocupada, otra variante con barra no resuelve el problema. Pasando
 * `incluirPropia` vuelve a entrar, para cuando se cambia por gusto y no por
 * necesidad.
 */
export function recomendadas(ejercicio, catalogo, opciones = {}) {
  const { incluirPropia = false, familias = ["maquina", "mancuerna", "barra", "corporal"] } = opciones;
  const propia = familiaDe(ejercicio.equipo);
  const todas = alternativas(ejercicio, catalogo, { limite: Infinity });
  if (!todas.length) return [];

  // El listón es relativo a la mejor opción que existe, no un número fijo: el
  // puntaje sirve para ordenar dentro de un grupo, no para comparar entre
  // ejercicios distintos. Si lo mejor que hay con mancuernas vale la quinta
  // parte que lo mejor que hay en total, no es una recomendación: para una
  // extensión de cuádriceps no HAY equivalente con mancuernas, y decirlo es
  // más útil que ofrecer una sentadilla y llamarla sustituto.
  const techo = todas[0].puntos;
  const minimo = techo * PROPORCION_MINIMA;

  return familias
    .filter((f) => FAMILIAS[f] && (incluirPropia || f !== propia))
    .map((f) => {
      const mejor = todas.find((c) => FAMILIAS[f].equipos.includes(c.equipo));
      if (!mejor || mejor.puntos < minimo) return null;
      return { ...mejor, familia: f, porQue: porQueSirve(ejercicio, mejor) };
    })
    .filter(Boolean);
}

/** Qué fracción del mejor puntaje tiene que alcanzar una recomendación. */
export const PROPORCION_MINIMA = 0.4;

/**
 * Una línea que explica por qué esa alternativa sustituye bien.
 *
 * Sin esto, "recomendada" es una palabra que hay que creerse. Con esto se
 * puede estar en desacuerdo, que es lo que hace útil una recomendación.
 */
export function porQueSirve(ejercicio, candidato) {
  const partes = [];

  if (candidato.patron && ejercicio.patron) {
    partes.push(
      candidato.patron === ejercicio.patron
        ? "mismo patrón de movimiento"
        : "otro patrón de movimiento"
    );
  }

  if (candidato.mecanica && ejercicio.mecanica && candidato.mecanica !== ejercicio.mecanica) {
    partes.push(
      candidato.mecanica === "compound"
        ? "pasa de aislamiento a compuesto"
        : "pasa de compuesto a aislamiento"
    );
  }

  const m = coincidenciaMuscular(ejercicio, candidato);
  if (m.compartidos.length) {
    partes.push(`también carga ${listar(m.compartidos)}`);
  }
  if (m.faltan.length) {
    partes.push(`deja fuera ${listar(m.faltan)}`);
  }
  if (m.extra.length) {
    partes.push(`suma ${listar(m.extra)}`);
  }
  if (!partes.length) {
    partes.push(`mismo trabajo de ${nombre(ejercicio.grupo)}`);
  }

  const frase = partes.join(", ");
  return frase.charAt(0).toUpperCase() + frase.slice(1) + ".";
}

function nombre(grupo) {
  return (GRUPOS[grupo] || grupo).toLowerCase();
}

function listar(grupos) {
  const n = grupos.map(nombre);
  if (n.length === 1) return n[0];
  return n.slice(0, -1).join(", ") + " y " + n[n.length - 1];
}

/** Busca una entrada del catálogo por id. */
export function buscar(catalogo, id) {
  return (catalogo.ejercicios || []).find((e) => e.id === id) || null;
}

/**
 * El ejercicio que toca hacer hoy en un hueco de la rutina: el original, o el
 * sustituto si hay uno registrado en la sesión.
 *
 * @returns {{ej:object, sustituido:boolean, original:object, clave:string}}
 *   `clave` es bajo qué id se guardan las series.
 */
export function resolver(ejercicio, sesion, catalogo) {
  const sustId = (sesion && sesion.sust && sesion.sust[ejercicio.id]) || null;
  const sust = sustId ? buscar(catalogo, sustId) : null;

  if (!sust) {
    return { ej: ejercicio, sustituido: false, original: ejercicio, clave: ejercicio.id };
  }

  // La prescripción es del hueco, no del sustituto: mismas series, reps, tempo
  // y descanso. Lo que cambia es el movimiento y a qué músculos cuenta.
  //
  // Todo lo que describe el MOVIMIENTO pasa a ser del sustituto, y eso incluye
  // `catalogoId`, de donde salen las fotos de la ventana de técnica: enseñar
  // las del original bajo el nombre del sustituto sería peor que no enseñar
  // ninguna. La técnica escrita se cae por lo mismo —el catálogo no la trae y
  // las indicaciones del original no aplican a otro movimiento—; `sustituyeA`
  // deja que la vista lo explique en vez de dejar huecos sin razón.
  return {
    ej: {
      ...ejercicio,
      nombre: sust.nombre,
      grupo: sust.grupo,
      secundarios: sust.secundarios,
      equipo: sust.equipo,
      mecanica: sust.mecanica,
      patron: sust.patron,
      catalogoId: sust.id,
      tecnica: null,
      sustituyeA: ejercicio.nombre,
      sugerido: "peso a criterio"
    },
    sustituido: true,
    original: ejercicio,
    sustituto: sust,
    clave: sust.id
  };
}

/** Registra una sustitución en la sesión. `sustId` null la deshace. */
export function sustituir(sesion, ejercicioId, sustId) {
  if (!sesion.sust) sesion.sust = {};
  if (sustId) sesion.sust[ejercicioId] = sustId;
  else delete sesion.sust[ejercicioId];
  return sesion;
}

/** Índice id -> {grupo, secundarios} del catálogo, para el conteo de volumen. */
export function gruposDelCatalogo(catalogo) {
  const indice = {};
  (catalogo.ejercicios || []).forEach((e) => {
    indice[e.id] = { grupo: e.grupo, secundarios: e.secundarios || [] };
  });
  return indice;
}
