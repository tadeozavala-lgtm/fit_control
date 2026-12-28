import { describe, it, expect } from "vitest";
import {
  OBJETIVOS, DIAS_SEMANA, DIAS_MINIMOS, FASES, TOPE_SUBIDA,
  faseDeSemana, serieKm, respetaRegla10, descargasBajan,
  calidadDeFase, ordenarDias, repartirSemana, repartirKm,
  generar, semanasEntre, semanaActual, semanaDe, diaDeFecha,
  sesionDeHoy, resumenPlan, describir, cumplimiento, conflictos,
  SESIONES, estructura, ZANCADAS, BLOQUES, FRACCION_MAXIMA, degradarSinSitio
} from "../src/logica/plan.js";

const MARCA = { km: 5, segundos: 1800 };
const TRES = ["mar", "jue", "sab"];
const COMBINACIONES = [
  ["mar", "jue", "sab"],
  ["lun", "mie", "vie"],
  ["lun", "mie", "vie", "dom"],
  ["mar", "jue", "sab", "dom"],
  ["lun", "mar", "mie", "jue", "vie"],
  ["lun", "mar", "mie", "jue", "vie", "sab"]
];

describe("objetivos", () => {
  it("cubre 5K, 10K y media maratón", () => {
    expect(Object.keys(OBJETIVOS)).toEqual(["5k", "10k", "21k"]);
  });

  it("a más distancia, más semanas y más volumen", () => {
    expect(OBJETIVOS["21k"].semanas).toBeGreaterThan(OBJETIVOS["10k"].semanas);
    expect(OBJETIVOS["10k"].semanas).toBeGreaterThan(OBJETIVOS["5k"].semanas);
    expect(OBJETIVOS["21k"].volumen.pico).toBeGreaterThan(OBJETIVOS["10k"].volumen.pico);
  });

  it("el pico siempre es mayor que el arranque", () => {
    Object.values(OBJETIVOS).forEach((o) => {
      expect(o.volumen.pico).toBeGreaterThan(o.volumen.inicio);
    });
  });
});

describe("fases", () => {
  it("arranca en base y termina en afinamiento", () => {
    expect(faseDeSemana(1, 10, 2)).toBe("base");
    expect(faseDeSemana(10, 10, 2)).toBe("afinamiento");
    expect(faseDeSemana(9, 10, 2)).toBe("afinamiento");
  });

  it("descarga cada cuarta semana", () => {
    expect(faseDeSemana(4, 12, 2)).toBe("descarga");
    expect(faseDeSemana(8, 12, 2)).toBe("descarga");
    expect(faseDeSemana(5, 12, 2)).not.toBe("descarga");
  });

  it("el afinamiento manda sobre la descarga: encadenarlas desentrena", () => {
    // Semana 12 de 12 con 2 de afinamiento: es múltiplo de 4 pero toca afinar.
    expect(faseDeSemana(12, 12, 2)).toBe("afinamiento");
  });

  it("todas las fases que produce están declaradas", () => {
    for (let n = 1; n <= 12; n++) {
      expect(Object.keys(FASES)).toContain(faseDeSemana(n, 12, 2));
    }
  });
});

describe("progresión de volumen", () => {
  it("la primera semana arranca en el volumen de inicio", () => {
    expect(serieKm(10, "10k")[0].km).toBe(OBJETIVOS["10k"].volumen.inicio);
  });

  it("nunca sube más de 10% entre semanas de carga", () => {
    ["5k", "10k", "21k"].forEach((o) => {
      expect(respetaRegla10(serieKm(OBJETIVOS[o].semanas, o)), o).toBe(true);
    });
  });

  it("este es el bug que tenía la primera versión: nada de saltos del 40% tras la descarga", () => {
    // Una recta de inicio a pico hacía que la semana posterior a una descarga
    // saltara casi 50%, justo cuando el cuerpo está menos preparado.
    const s = serieKm(12, "21k");
    const tras = s.findIndex((x) => x.fase === "descarga") + 1;
    const salto = (s[tras].km - s[tras - 1].km) / s[tras - 1].km;
    expect(salto).toBeLessThan(0.5);
    expect(respetaRegla10(s)).toBe(true);
  });

  it("las descargas siempre bajan respecto a la semana anterior", () => {
    ["5k", "10k", "21k"].forEach((o) => {
      expect(descargasBajan(serieKm(OBJETIVOS[o].semanas, o)), o).toBe(true);
    });
  });

  it("el afinamiento baja el volumen y la última semana es la más suave del final", () => {
    const s = serieKm(10, "10k");
    const afin = s.filter((x) => x.fase === "afinamiento");
    expect(afin).toHaveLength(2);
    expect(afin[1].km).toBeLessThan(afin[0].km);
    expect(afin[0].km).toBeLessThan(Math.max(...s.map((x) => x.km)));
  });

  it("nunca pasa del pico declarado", () => {
    ["5k", "10k", "21k"].forEach((o) => {
      const pico = OBJETIVOS[o].volumen.pico;
      serieKm(OBJETIVOS[o].semanas, o).forEach((s) => {
        expect(s.km).toBeLessThanOrEqual(pico + 0.1);
      });
    });
  });

  it("escala con el volumen actual del corredor", () => {
    const normal = serieKm(10, "10k", 1)[0].km;
    const masBajo = serieKm(10, "10k", 0.7)[0].km;
    expect(masBajo).toBeLessThan(normal);
  });
});

describe("tipos de sesión por fase", () => {
  it("la fase base no mete calidad: primero volumen", () => {
    expect(calidadDeFase("base", "10k")).toEqual([]);
  });

  it("la calidad aparece en construcción y sube en específico", () => {
    expect(calidadDeFase("construccion", "10k").length).toBeGreaterThan(0);
    expect(calidadDeFase("especifico", "5k").length).toBeGreaterThanOrEqual(
      calidadDeFase("construccion", "5k").length
    );
  });

  it("el 5K mete series y la media no: son adaptaciones distintas", () => {
    expect(calidadDeFase("especifico", "5k")).toContain("series");
    expect(calidadDeFase("especifico", "21k")).not.toContain("series");
  });

  it("el 10K también lleva series: antes se quedaba sin ninguna", () => {
    expect(calidadDeFase("especifico", "10k")).toContain("series");
  });

  it("las repeticiones van antes que las series, no después", () => {
    // Son cortas y entrenan la zancada sin cansar; las series son el trabajo
    // aeróbico duro. Meter series desde el principio es lo que rompe rodillas.
    ["5k", "10k", "21k"].forEach((o) => {
      expect(calidadDeFase("construccion", o), o).toContain("repeticiones");
      expect(calidadDeFase("construccion", o), o).not.toContain("series");
    });
  });

  it("una descarga no estrena la calidad del plan", () => {
    // Si venimos de base, la descarga con tempo subía la intensidad justo en
    // la semana que existe para bajarla.
    expect(calidadDeFase("descarga", "10k", "base")).toEqual([]);
    expect(calidadDeFase("descarga", "10k", "construccion")).toEqual(["tempo"]);
  });

  it("la lista rota por vuelta de fase para que no gane siempre el primero", () => {
    const v0 = calidadDeFase("construccion", "21k", "base", 0);
    const v1 = calidadDeFase("construccion", "21k", "base", 1);
    expect(v0[0]).not.toBe(v1[0]);
    expect([...v0].sort()).toEqual([...v1].sort());
  });

  it("el afinamiento solo toca ritmo objetivo", () => {
    expect(calidadDeFase("afinamiento", "10k")).toEqual(["ritmoObjetivo"]);
  });
});

describe("reparto de la semana", () => {
  it("ordena los días de lunes a domingo aunque lleguen revueltos", () => {
    expect(ordenarDias(["sab", "lun", "jue"])).toEqual(["lun", "jue", "sab"]);
  });

  it("la tirada larga va al último día libre de la semana", () => {
    const s = repartirSemana(TRES, ["tempo"], 30, 0.35);
    expect(s[s.length - 1].sesion).toBe("largo");
    expect(s[s.length - 1].dia).toBe("sab");
  });

  it("hay una sola tirada larga", () => {
    COMBINACIONES.forEach((dias) => {
      const s = repartirSemana(dias, ["tempo", "series"], 40, 0.35);
      expect(s.filter((x) => x.sesion === "largo")).toHaveLength(1);
    });
  });

  it("usa exactamente los días que se le dan, ni uno más", () => {
    COMBINACIONES.forEach((dias) => {
      const s = repartirSemana(dias, ["tempo"], 30, 0.35);
      expect(s.map((x) => x.dia)).toEqual(ordenarDias(dias));
    });
  });

  it("sin días no inventa nada", () => {
    expect(repartirSemana([], ["tempo"], 30, 0.35)).toEqual([]);
  });

  it("la suma de las sesiones cuadra con el volumen de la semana", () => {
    COMBINACIONES.forEach((dias) => {
      [12, 25.5, 47.3].forEach((km) => {
        const s = repartirSemana(dias, ["tempo", "ritmoObjetivo"], km, 0.35);
        const suma = s.reduce((a, x) => a + x.km, 0);
        expect(Math.abs(suma - km), `${dias.length} días, ${km} km`).toBeLessThan(0.05);
      });
    });
  });

  it("la tirada larga se lleva su fracción del volumen", () => {
    const s = repartirKm([{ dia: "sab", sesion: "largo" }, { dia: "mar", sesion: "facil" }], 20, 0.35);
    expect(s.find((x) => x.sesion === "largo").km).toBeCloseTo(7, 1);
  });

  it("la tirada larga es la sesión más larga de la semana", () => {
    COMBINACIONES.forEach((dias) => {
      const s = repartirSemana(dias, ["tempo"], 35, 0.4);
      const largo = s.find((x) => x.sesion === "largo");
      s.forEach((x) => expect(largo.km).toBeGreaterThanOrEqual(x.km));
    });
  });
});

describe("generar el plan", () => {
  it("devuelve un plan completo con sus semanas", () => {
    const r = generar({ objetivo: "10k", dias: TRES, marca: MARCA, hoy: "2026-10-22" });
    expect(r.ok).toBe(true);
    expect(r.plan.lista).toHaveLength(OBJETIVOS["10k"].semanas);
    expect(r.plan.lista[0].sesiones).toHaveLength(3);
  });

  it("exige un mínimo de días: con menos no se construye base", () => {
    const r = generar({ objetivo: "10k", dias: ["mar", "jue"], marca: MARCA });
    expect(r.ok).toBe(false);
    expect(r.error).toMatch(new RegExp(`${DIAS_MINIMOS} días`));
  });

  it("rechaza un objetivo que no existe", () => {
    expect(generar({ objetivo: "42k", dias: TRES }).ok).toBe(false);
  });

  it("rechaza un plazo tan corto que sería puro afinamiento", () => {
    const r = generar({ objetivo: "21k", dias: TRES, semanas: 3 });
    expect(r.ok).toBe(false);
    expect(r.error).toMatch(/semanas/);
  });

  it("acepta un plazo personalizado cuando hay fecha de carrera", () => {
    const r = generar({ objetivo: "10k", dias: TRES, semanas: 7, marca: MARCA });
    expect(r.ok).toBe(true);
    expect(r.plan.lista).toHaveLength(7);
    expect(r.plan.lista[6].fase).toBe("afinamiento");
  });

  it("pone los ritmos calculados con la marca del corredor, no de una tabla", () => {
    const r = generar({ objetivo: "10k", dias: TRES, marca: MARCA });
    const s = r.plan.lista[0].sesiones[0];
    expect(s.segPorKm).toBeGreaterThan(0);
    // El rodaje fácil tiene que ser más lento que el ritmo de 5K.
    expect(s.segPorKm).toBeGreaterThan(1800 / 5);
  });

  it("sin marca genera el plan igual, pero sin ritmos", () => {
    const r = generar({ objetivo: "10k", dias: TRES });
    expect(r.ok).toBe(true);
    expect(r.plan.lista[0].sesiones[0].segPorKm).toBeNull();
  });

  it("no arranca pegando un salto sobre lo que ya corre", () => {
    const bajo = generar({ objetivo: "10k", dias: TRES, kmActuales: 10 });
    const alto = generar({ objetivo: "10k", dias: TRES, kmActuales: 28 });
    expect(bajo.plan.lista[0].km).toBeLessThan(alto.plan.lista[0].km);
    expect(bajo.plan.lista[0].km).toBeLessThan(OBJETIVOS["10k"].volumen.inicio);
  });

  it("predice el tiempo de la carrera objetivo cuando hay marca", () => {
    const r = generar({ objetivo: "21k", dias: TRES, marca: MARCA });
    expect(r.plan.prediccion).toBeGreaterThan(1800);
  });

  it("cualquier combinación válida produce un plan sano", () => {
    ["5k", "10k", "21k"].forEach((o) => {
      COMBINACIONES.forEach((dias) => {
        const r = generar({ objetivo: o, dias, marca: MARCA });
        expect(r.ok, `${o} con ${dias.length} días`).toBe(true);
        expect(respetaRegla10(r.plan.lista), `${o} ${dias}`).toBe(true);
        expect(descargasBajan(r.plan.lista), `${o} ${dias}`).toBe(true);
        r.plan.lista.forEach((s) => {
          expect(s.sesiones).toHaveLength(dias.length);
          expect(s.km).toBeGreaterThan(0);
        });
      });
    });
  });
});

describe("ubicarse en el plan", () => {
  const plan = generar({ objetivo: "10k", dias: TRES, marca: MARCA, hoy: "2026-10-05" }).plan;

  it("cuenta semanas entre fechas", () => {
    expect(semanasEntre("2026-10-05", "2026-10-12")).toBe(1);
    expect(semanasEntre("2026-10-05", "2026-10-11")).toBe(0);
  });

  it("sabe en qué semana del plan va", () => {
    expect(semanaActual(plan, "2026-10-05")).toBe(1);
    expect(semanaActual(plan, "2026-10-19")).toBe(3);
  });

  it("no se pasa de la última semana aunque la fecha siga corriendo", () => {
    expect(semanaActual(plan, "2027-05-01")).toBe(plan.semanas);
  });

  it("traduce una fecha a día de la semana", () => {
    expect(diaDeFecha("2026-10-05")).toBe("lun");
    expect(diaDeFecha("2026-10-11")).toBe("dom");
    expect(DIAS_SEMANA).toContain(diaDeFecha("2026-10-22"));
  });

  it("da la sesión que toca hoy, o nada si hoy no se corre", () => {
    expect(sesionDeHoy(plan, "2026-10-06").sesion).toBeTruthy(); // martes
    expect(sesionDeHoy(plan, "2026-10-05")).toBeNull(); // lunes, no está en los días
  });

  it("la semana de hoy es la que corresponde", () => {
    expect(semanaDe(plan, "2026-10-12").n).toBe(2);
  });
});

describe("resumen y textos", () => {
  const plan = generar({ objetivo: "21k", dias: TRES, marca: MARCA }).plan;

  it("resume totales del plan", () => {
    const r = resumenPlan(plan);
    expect(r.semanas).toBe(12);
    expect(r.porSemana).toBe(3);
    expect(r.sesiones).toBe(36);
    expect(r.kmTotal).toBeGreaterThan(r.kmPico);
  });

  it("describe una sesión con sus kilómetros y ritmo", () => {
    expect(describir({ km: 8, segPorKm: 420 })).toBe("8 km a 7:00/km");
    expect(describir({ km: 8, segPorKm: null })).toBe("8 km");
  });
});

describe("cumplimiento contra lo corrido", () => {
  const semana = { km: 30 };

  it("compara lo planeado con lo registrado", () => {
    const c = cumplimiento(semana, [{ km: 10 }, { km: 8 }]);
    expect(c.corrido).toBe(18);
    expect(c.porcentaje).toBe(60);
  });

  it("sin carreras el cumplimiento es cero, no un error", () => {
    expect(cumplimiento(semana, []).porcentaje).toBe(0);
  });

  it("sin semana planeada no divide entre cero", () => {
    expect(cumplimiento(null, [{ km: 5 }]).porcentaje).toBe(0);
  });
});

describe("conflictos con los días de fuerza", () => {
  const plan = generar({ objetivo: "10k", dias: ["mar", "jue", "sab"], marca: MARCA }).plan;

  it("avisa cuando un día tiene fuerza y carrera", () => {
    const c = conflictos(plan, ["lun", "mar", "jue"]);
    expect(c.join(" ")).toMatch(/Martes y Jueves/);
    expect(c.join(" ")).toMatch(/después de las pesas/);
  });

  it("avisa si la tirada larga cae justo tras el día de pierna", () => {
    const c = conflictos(plan, ["vie"]);
    expect(c.join(" ")).toMatch(/tirada larga/);
  });

  it("sin choques no inventa avisos", () => {
    expect(conflictos(plan, ["lun", "mie"])).toEqual([]);
  });

  it("aguanta que no haya plan o no haya días de fuerza", () => {
    expect(conflictos(null, ["lun"])).toEqual([]);
    expect(conflictos(plan, null)).toEqual([]);
  });
});

describe("series, repeticiones y zancadas", () => {
  const MARCA2 = { km: 5, segundos: 1680 };
  const planDe = (objetivo, dias = ["mar", "jue", "sab"]) =>
    generar({ objetivo, dias, marca: MARCA2 }).plan;

  const sesionesDe = (plan) => plan.lista.flatMap((s) => s.sesiones);

  it("las tres distancias acaban teniendo trabajo rápido", () => {
    // Antes 10K y 21K entrenaban 10 y 12 semanas sin una sola sesión rápida.
    ["5k", "10k", "21k"].forEach((o) => {
      const rapidas = sesionesDe(planDe(o)).filter(
        (x) => x.sesion === "series" || x.sesion === "repeticiones"
      );
      expect(rapidas.length, o).toBeGreaterThan(0);
    });
  });

  it("y la media se queda en repeticiones, que es lo que le toca", () => {
    // Se corre al umbral, no al máximo: el tiempo de calidad rinde más en
    // tempo y ritmo objetivo.
    const s = sesionesDe(planDe("21k"));
    expect(s.some((x) => x.sesion === "repeticiones")).toBe(true);
    expect(s.some((x) => x.sesion === "series")).toBe(false);
  });

  it("las repeticiones usan el ritmo de repetición, que ya se calculaba y nadie usaba", () => {
    const r = sesionesDe(planDe("5k")).find((x) => x.sesion === "repeticiones");
    expect(SESIONES.repeticiones.ritmo).toBe("repeticion");
    expect(r.segPorKm).toBeGreaterThan(0);
    const series = sesionesDe(planDe("5k")).find((x) => x.sesion === "series");
    expect(r.segPorKm).toBeLessThan(series.segPorKm);
  });

  it("la fase base lleva zancadas: velocidad sin un día duro", () => {
    const base = planDe("21k").lista.filter((s) => s.fase === "base");
    base.forEach((s) =>
      expect(s.sesiones.some((x) => x.zancadas), `semana ${s.n}`).toBe(true)
    );
  });

  it("las zancadas van en un rodaje fácil, nunca en la larga ni en la calidad", () => {
    ["5k", "10k", "21k"].forEach((o) =>
      sesionesDe(planDe(o))
        .filter((x) => x.zancadas)
        .forEach((x) => expect(x.sesion, o).toBe("facil"))
    );
  });

  it("una semana con trabajo rápido propio no suma zancadas encima", () => {
    ["5k", "10k", "21k"].forEach((o) =>
      planDe(o).lista.forEach((s) => {
        const rapida = s.sesiones.some(
          (x) => x.sesion === "series" || x.sesion === "repeticiones"
        );
        if (rapida) expect(s.sesiones.some((x) => x.zancadas), `${o} S${s.n}`).toBe(false);
      })
    );
  });

  it("siempre queda un rodaje fácil además de la larga", () => {
    // Con tres días libres, llenar los dos que no son la larga con calidad
    // deja tres sesiones exigentes seguidas. A 110 kg eso es la tendinitis.
    ["5k", "10k", "21k"].forEach((o) =>
      [["mar", "jue", "sab"], ["lun", "mar", "jue", "sab"]].forEach((dias) =>
        planDe(o, dias).lista.forEach((s) =>
          expect(
            s.sesiones.filter((x) => x.sesion === "facil").length,
            `${o} ${dias.length}d S${s.n}`
          ).toBeGreaterThanOrEqual(1)
        )
      )
    );
  });
});

describe("estructura de la sesión de calidad", () => {
  it('"6 km a 4:20" no es una sesión de series: dice cuántas y de cuánto', () => {
    const e = estructura({ sesion: "series", km: 8 });
    expect(e.veces).toBeGreaterThanOrEqual(4);
    expect(e.metros).toBeGreaterThan(0);
    expect(e.texto).toMatch(/^\d+×\d+ m$/);
  });

  it("nunca bajan de cuatro tramos: tres de mil es un rodaje interrumpido", () => {
    [3, 5, 8, 12].forEach((km) =>
      expect(estructura({ sesion: "series", km }).veces, `${km} km`).toBeGreaterThanOrEqual(4)
    );
  });

  it("si no caben cuatro de mil, acorta el tramo en vez de recortar la sesión", () => {
    expect(estructura({ sesion: "series", km: 4 }).metros).toBeLessThan(1000);
    expect(estructura({ sesion: "series", km: 12 }).metros).toBe(1000);
  });

  it("y topa las repeticiones: pasadas ocho lo que se acumula es daño", () => {
    expect(estructura({ sesion: "repeticiones", km: 30 }).veces).toBe(8);
  });

  it("el bloque rápido nunca se come la sesión entera", () => {
    // Tiene que quedar sitio para calentamiento y vuelta a la calma. El barrido
    // arranca en 2 km a propósito: empezarlo en 4 fue lo que dejó pasar que una
    // sesión de 2.6 km saliera con 4×600, el 92% corriendo rápido.
    ["series", "repeticiones"].forEach((tipo) => {
      for (let km = 2; km <= 20; km += 0.1) {
        const e = estructura({ sesion: tipo, km: Math.round(km * 10) / 10 });
        if (!e) continue;
        expect((e.veces * e.metros) / 1000, `${tipo} ${km.toFixed(1)} km`).toBeLessThanOrEqual(
          km * FRACCION_MAXIMA + 1e-9
        );
      }
    });
  });

  it("cuando el mínimo no cabe bajo el tope, acorta el tramo en vez de forzarlo", () => {
    // El caso que se escapó: 2.6 km de sesión. Antes forzaba 4×600 porque el
    // mínimo mandaba; ahora baja a 400 y el bloque cabe.
    const e = estructura({ sesion: "series", km: 2.6 });
    expect(e.metros).toBe(400);
    expect((e.veces * e.metros) / 1000).toBeLessThanOrEqual(2.6 * FRACCION_MAXIMA);
  });

  it("y si ni el tramo más corto cabe, no inventa una sesión de calidad", () => {
    expect(estructura({ sesion: "series", km: 1.5 })).toBeNull();
    expect(estructura({ sesion: "repeticiones", km: 1 })).toBeNull();
  });

  it("solo la tienen las sesiones que la necesitan", () => {
    expect(estructura({ sesion: "facil", km: 8 })).toBeNull();
    expect(estructura({ sesion: "largo", km: 18 })).toBeNull();
    expect(estructura({ sesion: "tempo", km: 8 })).toBeNull();
    expect(estructura(null)).toBeNull();
  });

  it("describir pega el ritmo al tramo, no a la sesión entera", () => {
    // Los 6 km incluyen calentamiento y vuelta a la calma, que no se corren
    // a ritmo de serie.
    const texto = describir({ sesion: "series", km: 8, km2: 0, segPorKm: 300 });
    expect(texto).toMatch(/8 km · \d+×\d+ m a 5:00\/km · 2 min de trote/);
  });

  it("y anuncia las zancadas en el rodaje que las lleva", () => {
    const texto = describir({ sesion: "facil", km: 6, segPorKm: 420, zancadas: true });
    expect(texto).toMatch(/6 zancadas de 20 s/);
  });
});

describe("volúmenes de principiante", () => {
  const DIAS_TODOS = ["lun", "mar", "mie", "jue", "vie", "sab", "dom"];

  it("una sesión de calidad que no da para un bloque pasa a rodaje con zancadas", () => {
    // Llamarla "Series" y ponerle ritmo de intervalo sería mentir sobre lo que
    // se va a correr. Las zancadas sí caben en esa distancia.
    const [s] = degradarSinSitio([{ dia: "lun", sesion: "series", km: 1.5 }]);
    expect(s.sesion).toBe("facil");
    expect(s.zancadas).toBe(true);
  });

  it("y no toca las que sí caben", () => {
    const [s] = degradarSinSitio([{ dia: "lun", sesion: "series", km: 8 }]);
    expect(s.sesion).toBe("series");
    expect(s.zancadas).toBeUndefined();
  });

  it("el caso del reporte: 5K, 4 días y 8 km semanales", () => {
    const r = generar({
      objetivo: "5k", dias: ["lun", "mie", "vie", "dom"], kmActuales: 8, marca: MARCA
    });
    expect(r.ok).toBe(true);
    r.plan.lista.forEach((s) =>
      s.sesiones.forEach((x) => {
        const e = estructura(x);
        if (!e) return;
        const bloque = (e.veces * e.metros) / 1000;
        expect(bloque / x.km, `S${s.n} ${x.sesion} ${x.km} km ${e.texto}`).toBeLessThanOrEqual(
          FRACCION_MAXIMA + 1e-9
        );
      })
    );
  });

  it("ninguna combinación deja un bloque por encima del tope", () => {
    // El barrido que faltaba: tres distancias, de 3 a 7 días y desde volúmenes
    // de principiante hasta los de alguien que ya corre.
    ["5k", "10k", "21k"].forEach((objetivo) => {
      for (let n = DIAS_MINIMOS; n <= 7; n++) {
        [0, 5, 8, 12, 20, 30, 45, 70].forEach((kmActuales) => {
          const r = generar({ objetivo, dias: DIAS_TODOS.slice(0, n), kmActuales, marca: MARCA });
          expect(r.ok, `${objetivo} ${n}d ${kmActuales}km`).toBe(true);
          r.plan.lista.forEach((s) =>
            s.sesiones.forEach((x) => {
              const e = estructura(x);
              if (!e) return;
              const f = (e.veces * e.metros) / 1000 / x.km;
              expect(f, `${objetivo} ${n}d ${kmActuales}km S${s.n} ${x.km}km`).toBeLessThanOrEqual(
                FRACCION_MAXIMA + 1e-9
              );
            })
          );
        });
      }
    });
  });

  it("y ninguna deja una sesión de calidad sin su estructura", () => {
    // Si queda una, es que degradarSinSitio no la vio: tendría ritmo de
    // intervalo y ninguna instrucción de qué correr.
    ["5k", "10k", "21k"].forEach((objetivo) => {
      for (let n = DIAS_MINIMOS; n <= 7; n++) {
        [0, 8, 20, 45].forEach((kmActuales) => {
          const r = generar({ objetivo, dias: DIAS_TODOS.slice(0, n), kmActuales, marca: MARCA });
          r.plan.lista.forEach((s) =>
            s.sesiones.forEach((x) => {
              if (BLOQUES[x.sesion]) {
                expect(estructura(x), `${objetivo} ${n}d ${kmActuales}km S${s.n}`).not.toBeNull();
              }
            })
          );
        });
      }
    });
  });
});
