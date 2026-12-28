# fit_control

Registro de entrenamiento del **Protocolo Recomposición 4D + 5 Cardio**: 4 días de
fuerza (Torso A, Pierna A, Torso B, Pierna B) y 5 de cardio (3 de carrera en Zona 2, 2 de
HIIT de box). PWA sin dependencias de runtime, pensada para usarse con una mano,
con el teléfono en silencio y sin señal dentro del gimnasio.

## Qué hace

- Registro de series: peso, repeticiones y check, en **kg o lb** (se guarda siempre en kg).
- Timer de descanso que arranca solo al marcar una serie, con la duración prescrita.
- Comparación contra la sesión anterior y marca de récord en dorado (1RM estimado, Epley).
- Autollenado del peso de la última sesión, ajustado si toca semana de descarga.
- Pista de progresión: cuándo subir carga y cuándo bajarla.
- Guías de técnica por ejercicio, con fotos de inicio y fin del movimiento que se
  alternan, tabla de equivalencias kg↔lb y referencia de discos.
- Secuenciador de HIIT que canta los bloques en voz alta (opcional).
- Volumen semanal por grupo muscular contra su rango de referencia.
- Notas de sesión (sueño, energía, molestias) con alerta de fatiga acumulada.
- Running: zonas de pulso propias, registro de rodajes y predicción de tiempos.
- Cardio intercambiable: días libres, nueve modalidades y cinco protocolos de HIIT.
- Revisión de equilibrio: avisa del grupo corto, del sobrecargado y del que solo se entrena de rebote.
- Editor de prescripción desde el teléfono, como capa encima de la rutina.
- Generador de planes de 5K, 10K y media maratón sobre tus días disponibles.
- Nutrición: calorías y macros según lo que entrenaste, ajustados con tu peso real.
- Generador de rutinas de musculación desde un cuestionario de cinco preguntas.
- Sustituciones cuando la máquina está ocupada: recomendada en máquina y con mancuernas, con foto e historial propio por ejercicio.
- Progreso por ejercicio con minigráfica, respaldo JSON y exportación CSV.

## Correr el proyecto

```bash
npm install
npm run dev        # servidor local
npm test           # 553 tests
npm run validar    # valida rutina.json
npm run catalogo   # regenera el catálogo de sustituciones
npm run imagenes   # rebaja las fotos de técnica a public/ejercicios
npm run build      # genera dist/
```

## Instalar en el iPhone

1. Deja que Actions despliegue a GitHub Pages (Settings → Pages → Source: GitHub Actions).
2. Abre la URL **en Safari** (Chrome no ofrece la opción).
3. Compartir → **Añadir a pantalla de inicio**.

Queda con ícono propio, pantalla completa y funciona sin señal. Cuando haya una
versión nueva, la app muestra una barra para actualizar en vez de exigir dos
arranques.

## Editar la rutina

Todo vive en [`src/datos/rutina.json`](src/datos/rutina.json). No hay que tocar
código para cambiar un ejercicio:

```json
{
  "id": "pu1",
  "nombre": "Press banca con barra",
  "series": 4,
  "reps": "8",
  "repMax": 8,
  "tempo": "3-1-1-0",
  "rir": 2,
  "sugerido": "55–60 kg",
  "grupo": "pecho",
  "secundarios": ["triceps", "hombro"],
  "descanso": 120
}
```

- `repMax` es el tope del rango: al alcanzarlo en todas las series, la app sugiere subir peso.
- `sugerido` **siempre en kg**; la conversión a libras es automática.
- `grupo` y `secundarios` alimentan el volumen semanal. Sin `grupo`, el ejercicio
  no cuenta; el validador lo marca como error. Los grupos válidos están en
  `src/logica/volumen.js`.
- `equipo`, `mecanica` y `patron` ordenan las sustituciones. Un remo propone
  otros remos, no dominadas.
- `descanso` en segundos.

Desde el iPhone: [Working Copy](https://workingcopy.app) para editar y hacer
commit. Al hacer push, Actions corre `npm run validar` y los tests antes de
desplegar, así que un JSON roto nunca llega al teléfono.

## Estructura

```
src/
  datos/rutina.json      la rutina completa (editable sin tocar código)
  datos/catalogo.json    100 alternativas, generado con npm run catalogo
  datos/imagenes.json    qué fotos tiene cada ejercicio, generado con npm run imagenes
  logica/                funciones puras, 100% cubiertas por tests
    unidades.js          conversión kg ↔ lb
    fuerza.js            1RM estimado, progresión, récords, descarga
    almacen.js           persistencia, versión de esquema, migraciones, respaldo
    reloj.js             temporizador por hora de término
    secuencia.js         construye los bloques de HIIT desde el JSON
    volumen.js           series efectivas por grupo y semana ISO
    notas.js             señales de sesión y detección de fatiga
    carrera.js           zonas Karvonen, ritmos, Riegel y VDOT
    ajustes-rutina.js    capa de edición encima de rutina.json
    plan.js              generador de planes de carrera
    dias.js              qué cuesta soltar un día de fuerza
    generador.js         arma la rutina de fuerza desde el cuestionario
    nutricion.js         TMB, macros, topes de seguridad y tendencia
    gasto.js             gasto real leído de sesiones y carreras
    sustituciones.js     alternativas ordenadas por patrón y equipo
    avisos.js            flash, campana, voz
    cardio.js            modalidades, protocolos de HIIT y días configurables
    equilibrio.js        revisión de la rutina: directo vs rebote, dosis y patrones
    imagenes.js          resuelve las fotos de técnica de cada ejercicio
  ui/                    render; nada de lógica de negocio aquí
public/ejercicios/       199 fotos webp (3.2 MB), fuera del precaché
scripts/validar-rutina.js
tests/                   553 tests
```

## Decisiones que vale la pena conocer

**El peso se guarda siempre en kilogramos.** La unidad elegida solo afecta lo que
se muestra y lo que se captura. Así se puede alternar kg/lb a media sesión sin
desordenar el historial.

**El timer guarda una hora de término absoluta, no un contador.** iOS estrangula
los timers en segundo plano; un contador que resta 1 por tick se desfasa minutos.
Hay un test que simula 118 segundos congelados y verifica que la cuenta siga bien.

**El aviso principal es visual, no sonoro.** En iOS, Web Audio respeta el switch
de silencio y Safari no soporta vibración. El flash a pantalla completa es el
único canal que funciona siempre; la campana es el extra.

**El split es Torso / Pierna ×2, no Push / Pull / Legs / Full Body.** Con cuatro
sesiones de 60–70 min los dos dan la misma frecuencia (2× por grupo), y con
volumen y frecuencia igualados la diferencia entre splits es pequeña. Lo que
decidió fue el reparto del tiempo: el día de Legs pedía 70 min y el Full Body
se quedaba en 37. Repartido en torso/pierna son 58 / 49 / 55 / 62 min, con
todos los grupos dentro de rango. El costo: soltar un día para correr pesa más
que antes (ver más abajo), y los días de pierna caen martes y sábado, uno de
ellos con HIIT.

**Cada cambio de forma de los datos sube `ESQUEMA_ACTUAL` y agrega su migración**
en `almacen.js`. Un respaldo viejo siempre se puede restaurar.

## Generar la rutina de fuerza

La pestaña Rutina arma la rutina de musculación desde cinco preguntas: días por
semana, minutos por sesión, objetivo, equipo disponible y experiencia. La vista
previa se recalcula en cada toque, así que se puede mover el tiempo por sesión y
ver qué entra y qué se cae antes de aplicar nada.

Al aplicarla, **reemplaza las pestañas de fuerza**. Zona 2 y HIIT no se tocan:
vienen de `rutina.json` y el plan de carrera ya se encarga de ellos. Se vuelve a
la rutina original con un botón.

**El tiempo por sesión es una restricción dura, no una sugerencia.** Una rutina
de 70 minutos para quien tiene 45 no se cumple: se abandona a media sesión y lo
que se corta siempre es el final, que es donde está el trabajo accesorio. El
generador recorta él mismo, en este orden: una serie a los aislamientos,
aislamientos enteros desde el final, y solo entonces series a los compuestos.
Los compuestos son los que justifican la sesión.

Otras reglas del generador:

- **Un tope semanal para la bisagra de cadera.** Sin él metía peso muerto cuatro
  veces por semana, porque puntúa altísimo: es compuesto y arrastra media
  espalda y toda la cadena posterior.
- **Penaliza repetir patrón dentro de la sesión.** Cuatro empujes horizontales
  seguidos no son variedad, son el mismo estímulo cuatro veces.
- **Rellena por necesidad, no por orden de lista.** Con el orden de la
  plantilla, bíceps y core quedaban siempre fuera por ir al final.
- **Un día tiene que entrenar su grupo principal.** Con solo peso corporal salía
  un día "Legs" compuesto de dos ejercicios de core: pasaba el conteo y no era
  un día de pierna.

### El historial sobrevive

Regenerar la rutina no puede costar meses de registro. Dos piezas lo garantizan:

1. **Los ids se reciclan.** Un press de banca que ya existía conserva su id, y
   además hereda el peso sugerido que ya se conocía.
2. **El historial se busca por ejercicio, no por día.** El récord de un press de
   banca es del press de banca, no del lunes. Antes la búsqueda era por día, así
   que mover un ejercicio de Push a Torso A borraba sus marcas de la vista
   aunque conservara el id.

## Nutrición

La pestaña Comer calcula calorías y macronutrientes para cuatro objetivos
(perder grasa, recomposición, mantenimiento, ganar músculo).

**El gasto del entrenamiento no se estima, se lee.** La app ya sabe cuántas
series marcaste y cuántos kilómetros corriste, así que el gasto sale de ahí. Por
eso los factores de actividad son bajos: representan la vida diaria sin
entrenar. Multiplicar por un factor "muy activo" *y además* sumar el ejercicio
cuenta dos veces lo mismo, y es el error más común en estas calculadoras.

El entrenamiento se promedia sobre 14 días en vez de aplicarse al día: comer
según lo que entrenaste cada día produce saltos de 600 kcal que nadie sostiene,
y la grasa no se gana ni se pierde en 24 horas.

**Topes que no se pueden saltar:**

- El déficit nunca pasa del 20% del gasto.
- Las calorías nunca bajan del metabolismo basal, ni de 1500 en absoluto.
- La proteína se fija primero (hasta 2.2 g/kg en déficit) y la grasa tiene un
  mínimo de 0.8 g/kg; los carbohidratos se llevan el resto.
- Si las calorías no dan ni para proteína y grasa mínima, se recorta a
  proporción y la app avisa de que el objetivo es demasiado agresivo.

**La báscula corrige el cálculo.** Mifflin-St Jeor falla ±10% entre personas, así
que el número es solo el punto de partida. Registrando el peso, la app compara
la tendencia real (media móvil de 7 días, que filtra el ruido de agua y sal)
contra la que el plan espera, y propone un ajuste acotado a ±250 kcal. Si bajas
más del 1% del peso por semana sugiere **subir** calorías: a ese ritmo se va
músculo.

Nada de esto sustituye a un nutriólogo ni a una analítica.

## Planes de carrera

La pestaña Plan genera un bloque para 5K (8 semanas), 10K (10) o media maratón
(12). Se le dan los días libres y reparte ahí: **no inventa días**, así que los
cuatro de fuerza se respetan y el configurador marca con un punto los que ya
están ocupados.

Reglas de la progresión:

- El volumen sube como mucho **10% entre semanas de carga**. La comparación salta
  las descargas a propósito: la regla habla de progresión de carga, no de la
  diferencia entre una semana suave y la siguiente dura.
- **Descarga cada cuarta semana** al 75%, salvo dentro del afinamiento.
- La fase base no mete calidad. Primero volumen, que es lo que protege de la
  lesión; el tempo entra en construcción y las series solo en el 5K.
- La tirada larga va al último día libre y nunca pega con otra sesión dura.
- Si ya corres más o menos de lo que el bloque supone, todo se escala para no
  pegar un salto el primer día.

Los ritmos salen de tu marca en la pestaña Z2, no de una tabla. Sin marca el
plan se genera igual, pero sin ritmos.

### Bajar la fuerza a 3 días

Si el plan necesita un día más, el configurador ofrece soltar uno de pesas y
dice **cuál cuesta menos**, calculado sobre el volumen semanal real: no por
series perdidas sino por cuánto se hunde cada grupo bajo su mínimo. Perder 30
series repartidas entre ocho grupos no es lo mismo que perder 15 todas de
espalda.

Para esta rutina sale Pierna B (−27.5 series, déficit 11.5) frente a Torso B
(−34, déficit 13.5) o Torso A (−36.5, déficit 14.5). Al soltarlo propone dónde
recolocar lo que se pierde: 6 series de isquios, 2 de cuádriceps, 3 de core y
1 de glúteo y gemelo en Pierna A.

Con el split anterior (Push/Pull/Legs/Full Body) había un día barato: el full
body repartía poco trabajo entre muchos grupos. En torso/pierna cada día son la
mitad de las exposiciones de su región, así que **soltar cualquiera hunde algún
grupo**. Hay un test que lo comprueba.

El día **no se borra**: sigue en la rutina y si lo entrenas sus series cuentan
igual. Tres días es el piso; por debajo no se mantiene músculo en déficit.

## Editar desde el gimnasio

El lápiz de cada ejercicio abre un editor de series, reps, tempo, RIR, descanso
y peso sugerido. Los cambios se guardan como una **capa encima** de
`rutina.json`, no como una copia: si se despliega una versión nueva de la rutina,
conservas tus ajustes y heredas todo lo demás.

El músculo, el equipo y el patrón de movimiento no se editan ahí porque
alimentan el volumen semanal y el orden de las sustituciones; para eso se edita
`rutina.json` y se commitea.

Subir las series añade filas; bajarlas solo quita las que están vacías. Una
serie ya registrada no se borra nunca por cambiar un número.

## Running

La pestaña Z2 calcula tus zonas con **Karvonen** sobre la frecuencia cardiaca de
reserva (máxima menos reposo), no sobre la máxima pelada: con el mismo máximo,
dos personas con distinto reposo entrenan a pulsaciones distintas. La máxima se
estima con Tanaka (208 − 0.7 × edad), y se puede sustituir por una medida real.

Ahí mismo se registran los rodajes (distancia, tiempo, tipo, pulso y esfuerzo),
con kilómetros y ritmo medio de la semana, y un aviso si subes más de 10% de
volumen respecto a la semana anterior.

El predictor usa **Riegel** (T₂ = T₁ × (D₂/D₁)^1.06) para estimar tiempos en
otras distancias, y marca las que quedan a más de cuatro veces tu distancia de
referencia, donde la fórmula se vuelve optimista. Los ritmos de entrenamiento
salen del ritmo de umbral, despejado de Riegel como el que sostendrías una hora.

Todas las fórmulas están implementadas desde cero; no se reproducen tablas
publicadas de ningún libro.

## Notas de sesión

Al pie de cada día de fuerza hay tres escalas de 1 a 5 (sueño, energía, molestias)
y un campo de texto. Con 4 días de fuerza, 5 de cardio y déficit calórico, el
estancamiento se anuncia antes en esas señales que en los pesos.

Dos sesiones seguidas con sueño o energía en 2 o menos, o molestias repetidas en
3 o más, disparan una alerta con qué hacer. Una sola sesión mala no dice nada:
todos tenemos días.

## Sustituciones

Si la máquina está ocupada, el botón ⇄ de cada ejercicio ofrece alternativas del
mismo grupo muscular, priorizando **otro equipo** y **el mismo patrón de
movimiento**. La prescripción no cambia (mismas series, reps, tempo y descanso),
las series cuentan igual para el volumen semanal, y el historial del sustituto
se guarda aparte para no contaminar los récords del original.

Arriba de la lista van las **recomendadas por tipo de equipo**: la mejor opción
en máquina, la mejor con mancuernas y, si aplica, con barra o a peso corporal.
Responden la pregunta que uno se hace de pie frente a la máquina ocupada —"¿con
qué lo saco?"— que la lista por puntaje no contesta: las ocho primeras pueden
ser todas de polea y no decir nada de la mancuerna. La familia del propio
ejercicio queda fuera, porque si lo que está ocupado es la barra, otra variante
con barra no resuelve nada.

Cada una lleva su porqué en una línea: si conserva el patrón de movimiento, si
pasa de compuesto a aislamiento, y qué músculos comparte, pierde o añade
respecto al original. Sin eso, "recomendada" es una palabra que hay que
creerse; con eso se puede estar en desacuerdo, que es lo que la hace útil.

Una familia se queda callada cuando lo mejor que tiene no llega al 40% del
puntaje de la mejor alternativa que existe. Para una extensión de cuádriceps no
hay equivalente con mancuernas, y decirlo vale más que ofrecer una sentadilla y
llamarla sustituto.

Cada alternativa se lista con una miniatura: media docena de nombres traducidos
no dicen gran cosa frente a una máquina ocupada, y la foto se reconoce de un
vistazo. Al sustituir, la ventana de técnica pasa a ser la del sustituto —sus
fotos, no las del original—, y como el catálogo no trae técnica escrita, en vez
de prestarle las indicaciones del original (que son de otro movimiento) lo dice
y deja mandar a las fotos, el tempo y el RIR.

El catálogo son 100 ejercicios seleccionados y traducidos de
[free-exercise-db](https://github.com/yuhonas/free-exercise-db) (The Unlicense,
dominio público), generados con `npm run catalogo` y commiteados: la app no
depende de la red en tiempo de ejecución.

## Mecánica del ejercicio

El botón de información abre, arriba de la ficha, **dos fotos del ejercicio que
se alternan**: inicio y fin del movimiento. Es lo que haría un GIF, sin GIF ni
vídeo. Se puede pausar, y si el teléfono pide menos animación
(`prefers-reduced-motion`) arrancan quietas.

Son las mismas fotos de
[free-exercise-db](https://github.com/yuhonas/free-exercise-db) (The Unlicense,
dominio público), rebajadas a 520 px y WebP con `npm run imagenes`: 12 MB en
origen quedan en 3.2 MB para los 100 ejercicios.

**Las fotos no van en el precaché del service worker.** La app instalada pesa
~220 KB; sumarle 3 MB encarecería cada instalación y cada actualización por unas
fotos que se miran de vez en cuando. Se guardan la primera vez que se abre cada
ejercicio (`CacheFirst` sobre `/ejercicios/`) y de ahí en adelante están offline.
Conviene abrir la ficha de los ejercicios nuevos **antes** de bajar al sótano del
gimnasio; si no hay red y no están guardadas, el modal lo dice en vez de dejar un
hueco en blanco. Hay tests que vigilan que las fotos no se cuelen al precaché.

## Sesiones del plan de carrera

Cinco tipos, y el orden en que entran importa más que la lista:

| | Ritmo | Cuándo |
|---|---|---|
| Rodaje fácil | Fácil / Z2 | Siempre. En base y descarga lleva **6 zancadas de 20 s** al final |
| Tirada larga | Fácil | Siempre, el último día libre de la semana |
| Repeticiones | Repetición | Construcción. Tramos cortos con recuperación completa |
| Series | Intervalo | Específico, en 5K y 10K |
| Tempo / Ritmo objetivo | Umbral / Maratón | Construcción y específico |

**Las repeticiones van antes que las series.** Son cortas y entrenan la zancada
y la economía sin cansar el sistema aeróbico; las series, a ritmo de intervalo,
son el trabajo duro. Meter series desde el principio es lo que rompe rodillas a
110 kg. Las zancadas cubren las semanas de puro volumen: velocidad sin gastar
un día duro.

La media maratón no lleva series a propósito —se corre al umbral, no al máximo,
y el tiempo de calidad rinde más en tempo y ritmo objetivo—, pero sí
repeticiones y zancadas.

Cada sesión de calidad dice cuántos tramos y de cuánto: "9.4 km · 5×1000 m a
4:20/km · 2 min de trote". El tramo se elige para que salgan al menos cuatro y
para que el bloque rápido no pase del 80% de la sesión —el resto es
calentamiento y vuelta a la calma— y las repeticiones topan en ocho, porque
pasadas esas lo que se acumula es daño.

Cuando esas dos cosas chocan manda el tope: en una sesión de 2.6 km, el tramo
baja a 400 m en vez de forzar cuatro de 600 y dejar el 92% de la sesión
corriendo rápido. Y si ni el tramo más corto cabe —volúmenes de principiante,
donde la sesión de calidad son 1.5 km— deja de ser una sesión de calidad y pasa
a rodaje fácil con zancadas, que es el trabajo rápido que sí cabe ahí.

## Equilibrio de la rutina

El volumen por grupo responde "¿cuántas series recibe el pecho?". `equilibrio.js`
responde lo que un entrenador pregunta después y una suma por grupo no enseña:

- **¿Es trabajo directo o de rebote?** Diez series de glúteo que salen todas de
  sentadillas y pesos muertos no son diez series de glúteo: nunca se le pidió al
  glúteo que fuera el protagonista. Es exactamente lo que pasaba aquí.
- **¿Cabe en una sesión?** Pasadas unas diez series del mismo músculo el mismo
  día, las siguientes rinden cada vez menos. Veinte series de espalda repartidas
  en dos días no son lo mismo que veinte el martes.
- **¿Empuja tanto como tira?** Más banca que remo adelanta el hombro. El aviso
  no es simétrico a propósito: tirar de más es sano, empujar de más no.
- **¿La rodilla manda sobre la cadera?** En alguien que corre, un cuádriceps muy
  por encima del isquio y el glúteo acaba en rodilla dolorida.

Pasarse del rango no siempre significa lo mismo, y los avisos lo separan: si el
exceso es **directo**, sobran series y se pueden quitar; si llega de rebote —el
hombro recibe algo de cada press y de cada remo— el número avisa pero no hay
nada que recortar sin rehacer la rutina. El 0.5 de las series secundarias es una
aproximación, no una medida.

La revisión sale en dos sitios: en Progreso, sobre la rutina en uso, y en la
vista previa del generador, antes de aplicar nada.

**El generador la aplica mientras arma**, no solo al terminar: reparte mirando
la necesidad semanal de cada grupo en proporción a su mínimo, no la de la
sesión; recorta series en vez de borrar ejercicios cuando un grupo llega a su
techo; y al final tapa los huecos que la plantilla no cubre —un grupo corto, uno
sin trabajo directo, un patrón que falta— con un ejercicio directo, si cabe en el
tiempo. De 3 a 6 días no deja ningún grupo corto, ninguno sin trabajo propio y
ningún desequilibrio grave de empuje contra tracción. Con 2 días no alcanza, y
en vez de fingir lo dice.

## Cardio intercambiable

El objetivo del cardio aquí es salud cardiovascular, no un tiempo en una
carrera. Eso cambia la pregunta: el corazón no sabe si estás corriendo o
remando, solo sabe cuánto tiempo pasas en qué zona. Así que **los días y la
modalidad se eligen desde la app**, en la propia pestaña de cardio, y no están
escritos en `rutina.json`.

Nueve modalidades para Zona 2 y HIIT (carrera, caminata en inclinación, bici,
elíptica, remo, escaladora, natación, cuerda y box) y cinco protocolos de
intervalos (4×4 noruego, 30-30, 10-20-30, cuerda + sombra y EMOM de box). El
protocolo es independiente de la modalidad: un 4×4 es un 4×4 pedaleando,
remando o corriendo, y la secuencia se reescribe con el verbo que toca
("4 min FUERTE · pedalea fuerte").

**Las zonas se recalculan al cambiar de modalidad.** La frecuencia máxima no es
la misma en todas: en bici se alcanzan unas 5 pulsaciones menos que corriendo y
nadando unas 12, porque hay menos masa muscular en juego y, en el agua, cuenta
la posición horizontal. Usar la máxima de correr para nadar sube el techo de la
Zona 2 unas 8 pulsaciones, y lo que parece rodaje suave ya es tempo. Cada
modalidad trae su corrección y la vista dice de dónde sale.

La app también avisa cuando la modalidad del día pisa el músculo que toca
entrenar: remar antes de un día de torso deja la espalda cansada, y la bici
hace lo propio con el cuádriceps antes de pierna. No lo prohíbe, lo dice.

Los días de fuerza ya no llevan escrito "+ 30 min de carrera Zona 2": esa línea
se calcula desde la configuración, así que sigue siendo verdad cuando el cardio
se mueve de día.

## Respaldo

Pestaña Progreso → *Respaldar (JSON)*. Los datos viven solo en el teléfono:
conviene hacerlo cada 3 o 4 semanas. *Restaurar respaldo* fusiona en vez de
sobrescribir, y ante conflicto se queda con la sesión más completa.

## Pendientes

Ver los issues abiertos. Lo principal: volumen semanal por grupo muscular,
sustituciones de ejercicio y notas de sesión (sueño, energía, molestias).
