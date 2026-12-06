import type { BaseUnit, FoodDraft, Measure } from '../types';

/**
 * Base local de MacroTrack: alimentos básicos, platillos mexicanos, cadenas, bebidas y botanas.
 * Funciona sin internet y aparece antes que las bases externas.
 *
 * IMPORTANTE: son valores de REFERENCIA aproximados, tomados de tablas de composición
 * (USDA/SMAE), información publicada por las cadenas (puede variar por país y receta)
 * y recetas típicas para los platillos caseros. No sustituyen la etiqueta del producto.
 * Cada alimento se puede corregir desde la app: al registrarlo se guarda una copia editable.
 */
export type MxGroup = 'basico' | 'platillo' | 'cadena' | 'bebida' | 'botana';

export interface MxFood {
  slug: string;
  name: string;
  brand: string;
  group: MxGroup;
  baseAmount: number;
  baseUnit: BaseUnit;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  measures: Measure[];
  /** Palabras extra para la búsqueda (sinónimos). */
  kw: string;
}

type M = [string, number][];
const mk =
  (group: MxGroup) =>
  (slug: string, name: string, brand: string, base: [number, BaseUnit], n: [number, number, number, number], measures: M = [], kw = ''): MxFood => ({
    slug,
    name,
    brand,
    group,
    baseAmount: base[0],
    baseUnit: base[1],
    kcal: n[0],
    protein: n[1],
    carbs: n[2],
    fat: n[3],
    measures: measures.map(([label, amount]) => ({ label, amount })),
    kw,
  });

const B = mk('basico');
const P = mk('platillo');
const C = mk('cadena');
const D = mk('bebida');
const S = mk('botana');
const G: [number, BaseUnit] = [100, 'g'];
const ML: [number, BaseUnit] = [100, 'ml'];
const U: [number, BaseUnit] = [1, 'unidad'];
const POR: [number, BaseUnit] = [1, 'porción'];

export const MX_FOODS: MxFood[] = [
  // ---------- Frutas ----------
  B('platano', 'Plátano', '', G, [89, 1.1, 22.8, 0.3], [['pieza mediana', 118], ['taza rebanado', 150]], 'banana platano tabasco'),
  B('manzana', 'Manzana', '', G, [52, 0.3, 13.8, 0.2], [['pieza mediana', 182], ['taza picada', 125]], 'apple'),
  B('pera', 'Pera', '', G, [57, 0.4, 15.2, 0.1], [['pieza mediana', 178], ['taza picada', 140]], 'pear'),
  B('mandarina', 'Mandarina', '', G, [53, 0.8, 13.3, 0.3], [['pieza', 88]], 'tangerine'),
  B('naranja', 'Naranja', '', G, [47, 0.9, 11.8, 0.1], [['pieza', 131]], 'orange'),
  B('papaya', 'Papaya', '', G, [43, 0.5, 10.8, 0.3], [['taza picada', 145]], ''),
  B('fresa', 'Fresas', '', G, [32, 0.7, 7.7, 0.3], [['taza', 152]], 'fresa strawberry'),
  B('mango', 'Mango', '', G, [60, 0.8, 15, 0.4], [['pieza', 200], ['taza picado', 165]], ''),
  // ---------- Verduras ----------
  B('lechuga', 'Lechuga', '', G, [15, 1.4, 2.9, 0.2], [['taza', 47]], 'ensalada'),
  B('zanahoria', 'Zanahoria', '', G, [41, 0.9, 9.6, 0.2], [['taza rallada', 110], ['pieza', 61]], ''),
  B('pepino', 'Pepino', '', G, [15, 0.7, 3.6, 0.1], [['taza rebanado', 104], ['pieza', 300]], ''),
  B('chayote', 'Chayote cocido', '', G, [24, 0.6, 5.1, 0.5], [['taza', 160]], ''),
  B('ejote', 'Ejotes cocidos', '', G, [35, 1.9, 7.9, 0.3], [['taza', 125]], 'judias verdes'),
  B('acelga', 'Acelgas cocidas', '', G, [20, 1.9, 4.1, 0.1], [['taza', 175]], ''),
  B('verduras-mix', 'Verduras cocidas (chayote, zanahoria, ejote)', '', G, [33, 1.1, 7.4, 0.3], [['taza', 150]], 'verduras al vapor'),
  B('jitomate', 'Jitomate', '', G, [18, 0.9, 3.9, 0.2], [['pieza', 123]], 'tomate'),
  B('aguacate', 'Aguacate', '', G, [160, 2, 8.5, 14.7], [['pieza', 150], ['1/3 de pieza', 50]], 'palta'),
  B('papa-cocida', 'Papa cocida sin cáscara', '', G, [87, 1.9, 20.1, 0.1], [['taza', 156], ['pieza', 170]], 'patata'),
  B('salsa-tomate', 'Salsa de tomate sin grasa (puré)', '', G, [38, 1.7, 9, 0.2], [['taza', 245], ['1/2 taza', 122]], 'pure de tomate'),
  // ---------- Cereales y tubérculos ----------
  B('tortilla-maiz', 'Tortilla de maíz', '', G, [218, 5.7, 44.6, 2.9], [['pieza', 30]], ''),
  B('tortilla-harina', 'Tortilla de harina', '', G, [312, 8.2, 49, 8], [['pieza', 45]], ''),
  B('arroz-cocido', 'Arroz blanco cocido', '', G, [130, 2.7, 28.2, 0.3], [['taza', 158]], ''),
  B('pasta-cocida', 'Pasta cocida', '', G, [158, 5.8, 30.9, 0.9], [['taza', 140]], 'spaghetti espagueti'),
  B('bolillo', 'Bolillo', '', G, [270, 9, 53, 2.5], [['pieza', 65]], 'pan blanco telera'),
  B('pan-tostado', 'Pan tostado', '', G, [410, 13, 70, 6], [['pieza', 11]], 'bimbo tostado'),
  B('avena', 'Avena en hojuelas', '', G, [389, 16.9, 66.3, 6.9], [['cda', 5], ['taza', 80]], 'oats quaker'),
  B('pan-molido', 'Pan molido', '', G, [395, 13.4, 72, 5.3], [['cda', 7]], 'empanizar'),
  B('amaranto', 'Amaranto reventado', '', G, [374, 13.6, 65, 7], [['cda', 5], ['taza', 40]], 'alegria'),
  B('cheerios-avena', 'Cereal Cheerios (avena)', 'Nestlé', G, [357, 10.7, 73, 7], [['taza', 28]], 'cereal cheerios'),
  B('corn-flakes', 'Cereal Corn Flakes', "Kellogg's", G, [357, 7, 84, 0.4], [['taza', 28]], 'cereal hojuelas de maiz zucaritas'),
  B('salmas', 'Salmas (horneadas)', 'Sanissimo', G, [390, 8, 78, 4], [['paquete individual', 13]], 'galletas sanissimo'),
  B('tostada-sanissimo', 'Tostada horneada', 'Sanissimo', G, [390, 8, 76, 5], [['pieza', 11]], 'tostada horneada'),
  B('barrita-nutriwell', 'Barrita de cereal', 'Nutriwell', G, [400, 8, 70, 10], [['pieza', 25]], 'barra nutri well'),
  // ---------- Lácteos ----------
  B('leche-lala100-light', 'Leche deslactosada light Lala 100', 'Lala', ML, [40, 3.8, 4.8, 0.6], [['taza (240 ml)', 240]], 'leche light deslactosada'),
  B('leche-entera', 'Leche entera', '', ML, [62, 3.2, 4.7, 3.3], [['taza (240 ml)', 240]], ''),
  B('leche-almendra', 'Leche de almendra sin azúcar', '', ML, [15, 0.4, 0.4, 1.1], [['taza (240 ml)', 240]], 'almond milk'),
  B('yogurt-griego', 'Yogurt griego natural sin azúcar', '', G, [59, 10.2, 3.6, 0.4], [['cda', 15], ['taza', 245]], 'yogur'),
  B('skyr', 'Yogurt griego tipo skyr natural', '', G, [63, 11, 4, 0.2], [['envase individual', 150]], 'yogur skyr'),
  B('queso-panela', 'Queso panela', '', G, [230, 18, 3, 16], [['rebanada (40 g)', 40]], ''),
  B('queso-oaxaca', 'Queso Oaxaca', '', G, [300, 22, 2, 23], [['tira (30 g)', 30]], 'quesillo hebra'),
  B('parmesano', 'Queso parmesano rallado', '', G, [431, 38.5, 4.1, 28.6], [['cdta', 2], ['cda', 5]], 'parmesano parmensano'),
  // ---------- Proteínas ----------
  B('huevo', 'Huevo entero', '', G, [143, 12.6, 0.7, 9.5], [['pieza', 50]], ''),
  B('clara', 'Clara de huevo', '', G, [52, 10.9, 0.7, 0.2], [['pieza', 33]], 'claras'),
  B('atun-agua', 'Atún en agua (escurrido)', '', G, [116, 25.5, 0, 0.8], [['sobre', 74], ['lata', 100]], 'tuny dolores'),
  B('atun-filete', 'Filete de atún a la plancha', '', G, [130, 29, 0, 0.6], [], 'atun fresco'),
  B('pescado-blanco', 'Pescado blanco a la plancha (tilapia)', '', G, [128, 26.2, 0, 2.7], [], 'mojarra basa tilapia'),
  B('salmon', 'Salmón cocido', '', G, [206, 22.1, 0, 12.4], [], ''),
  B('pechuga-pollo', 'Pechuga de pollo cocida sin piel', '', G, [165, 31, 0, 3.6], [], 'pollo'),
  B('res-molida', 'Carne de res molida 90/10 cocida', '', G, [217, 26.1, 0, 11.7], [], 'carne molida'),
  B('res-fajitas', 'Fajitas de res cocidas', '', G, [200, 29, 0, 8.7], [], 'bistec res'),
  B('jamon-pavo', 'Jamón de pavo', '', G, [110, 17, 3, 3], [['rebanada', 20]], ''),
  B('proteina-polvo', 'Proteína en polvo (whey)', '', G, [400, 80, 10, 5], [['scoop', 30]], 'whey suero'),
  B('frijoles-cocidos', 'Frijoles de la olla', '', G, [127, 8.7, 22.8, 0.5], [['taza', 172], ['1/2 taza', 86]], 'frijol'),
  // ---------- Grasas y oleaginosas ----------
  B('almendras', 'Almendras', '', G, [579, 21.2, 21.6, 49.9], [['pieza', 1.2]], ''),
  B('nuez', 'Nuez', '', G, [654, 15.2, 13.7, 65.2], [['mitad', 2]], 'walnut'),
  B('crema-mani', 'Crema de cacahuate sin azúcar', '', G, [588, 25, 20, 50], [['cdta', 5], ['cda', 16]], 'mantequilla de mani crema de mani'),
  B('crema-almendra', 'Crema de almendra sin azúcar', '', G, [614, 21, 19, 56], [['cdta', 5], ['cda', 16]], ''),
  B('aceite', 'Aceite vegetal / de oliva', '', ML, [884, 0, 0, 100], [['cdta', 4.5], ['cda', 13.5]], 'oliva'),
  B('aderezo-mostaza-miel', 'Aderezo de mostaza y miel', 'Clemente Jacques', G, [180, 2, 30, 5], [['cda', 15]], 'mostaza miel clemente'),
  B('azucar', 'Azúcar', '', G, [387, 0, 100, 0], [['cdta', 4]], ''),

  // ---------- Platillos mexicanos (porción típica, valores estimados) ----------
  P('quesabirria', 'Quesabirria', '', U, [330, 18, 20, 20], [], 'birria taco quesadilla'),
  P('taco-birria', 'Taco de birria', '', U, [200, 12, 14, 11], [], ''),
  P('consome-birria', 'Consomé de birria', '', [240, 'ml'], [120, 10, 3, 7], [], 'caldo birria'),
  P('birria-plato', 'Birria de res (plato, 150 g)', '', POR, [290, 30, 3, 18], [], ''),
  P('pozole-rojo', 'Pozole rojo de cerdo (plato)', '', POR, [380, 26, 36, 14], [], 'pozole'),
  P('pozole-blanco-pollo', 'Pozole blanco de pollo (plato)', '', POR, [320, 26, 34, 8], [], 'pozole'),
  P('tostada-pozole', 'Tostada frita (para pozole)', '', U, [60, 1, 7, 3], [], 'tostada'),
  P('empanada-queso-frita', 'Empanada de queso de hebra frita', '', U, [280, 9, 22, 17], [], 'empanadita quesadilla'),
  P('empanada-queso-horneada', 'Empanada de queso horneada', '', U, [220, 9, 24, 10], [], 'empanadita'),
  P('chilaquiles-rojos-pollo', 'Chilaquiles rojos con pollo (plato)', '', POR, [550, 28, 50, 26], [], 'chilaquiles'),
  P('chilaquiles-verdes-huevo', 'Chilaquiles verdes con huevo (plato)', '', POR, [520, 20, 48, 27], [], 'chilaquiles'),
  P('chilaquiles-solos', 'Chilaquiles con crema y queso (plato)', '', POR, [450, 12, 48, 23], [], 'chilaquiles'),
  P('taco-pastor', 'Taco al pastor', '', U, [150, 8, 13, 7], [], 'tacos'),
  P('taco-bistec', 'Taco de bistec', '', U, [160, 10, 13, 7], [], 'tacos asada'),
  P('taco-suadero', 'Taco de suadero', '', U, [190, 9, 13, 11], [], 'tacos'),
  P('quesadilla-maiz', 'Quesadilla de queso (tortilla de maíz)', '', U, [220, 10, 16, 13], [], ''),
  P('quesadilla-harina', 'Quesadilla de queso (tortilla de harina)', '', U, [300, 12, 24, 17], [], ''),
  P('gringa', 'Gringa al pastor', '', U, [400, 20, 26, 23], [], ''),
  P('torta-jamon', 'Torta de jamón', '', U, [450, 20, 50, 18], [], ''),
  P('enchiladas-verdes', 'Enchiladas verdes de pollo (3 piezas)', '', POR, [600, 34, 45, 30], [], 'enchiladas suizas'),
  P('tamal-salado', 'Tamal rojo o verde', '', U, [300, 9, 30, 16], [], 'tamal de pollo puerco'),
  P('tamal-dulce', 'Tamal dulce', '', U, [280, 3, 45, 10], [], ''),
  P('sope', 'Sope con frijoles, pollo y crema', '', U, [250, 11, 25, 12], [], ''),
  P('gordita-chicharron', 'Gordita de chicharrón', '', U, [330, 9, 30, 19], [], ''),
  P('tostada-tinga', 'Tostada de tinga', '', U, [220, 13, 18, 10], [], ''),
  P('elote-vaso', 'Esquite / elote en vaso con mayonesa y queso (mediano)', '', U, [350, 8, 35, 20], [], 'esquites elote'),
  P('frijoles-refritos', 'Frijoles refritos (1/2 taza)', '', POR, [140, 7, 20, 3.5], [], 'frijol'),
  P('arroz-rojo', 'Arroz rojo (1/2 taza)', '', POR, [120, 2, 22, 3], [], 'arroz a la mexicana'),
  P('guacamole', 'Guacamole', '', G, [160, 2, 8.5, 14.7], [['cda', 15]], ''),
  P('huevo-mexicana', 'Huevos a la mexicana (2 huevos)', '', POR, [200, 13, 4, 15], [], ''),
  P('menudo', 'Menudo / pancita (plato)', '', POR, [300, 25, 15, 15], [], 'pancita'),
  P('concha', 'Concha (pan dulce)', '', U, [320, 6, 46, 12], [], 'pan dulce'),
  P('churro', 'Churro', '', U, [120, 1, 13, 7], [], ''),
  P('hamburguesa-casera', 'Hamburguesa casera con queso', '', U, [550, 32, 32, 30], [], 'hamburguesa'),
  P('hot-dog-casero', 'Hot dog casero', '', U, [300, 11, 24, 18], [], 'hotdog salchicha'),
  P('pizza-pepperoni', 'Pizza de pepperoni (rebanada grande)', '', U, [310, 13, 35, 13], [], 'pizza'),
  P('pizza-queso', 'Pizza de queso (rebanada grande)', '', U, [280, 12, 34, 10], [], 'pizza'),
  P('pizza-hawaiana', 'Pizza hawaiana (rebanada grande)', '', U, [290, 13, 36, 10], [], 'pizza'),

  // ---------- Cadenas (valores publicados aprox.; pueden variar en México) ----------
  C('lc-pepperoni', 'Pizza Classic pepperoni, rebanada (1/8 de 14")', 'Little Caesars', U, [280, 12, 31, 11], [], 'pizza hot n ready'),
  C('lc-queso', 'Pizza Classic queso, rebanada (1/8 de 14")', 'Little Caesars', U, [250, 11, 31, 9], [], 'pizza'),
  C('lc-crazy-bread', 'Crazy Bread (1 pieza)', 'Little Caesars', U, [100, 3, 15, 3], [], 'pan'),
  C('dom-pepperoni-m', 'Pizza pepperoni mediana Hand Tossed, rebanada (1/8)', "Domino's", U, [230, 10, 25, 10], [], 'pizza dominos'),
  C('dom-pepperoni-g', 'Pizza pepperoni grande Hand Tossed, rebanada (1/8)', "Domino's", U, [320, 13, 36, 14], [], 'pizza dominos'),
  C('dom-queso-m', 'Pizza de queso mediana Hand Tossed, rebanada (1/8)', "Domino's", U, [200, 8, 25, 8], [], 'pizza dominos'),
  C('mc-bigmac', 'Big Mac', "McDonald's", U, [590, 25, 46, 34], [], 'hamburguesa mcdonalds'),
  C('mc-cuarto', 'Cuarto de libra con queso', "McDonald's", U, [520, 30, 42, 26], [], 'hamburguesa mcdonalds quarter'),
  C('mc-hamburguesa', 'Hamburguesa sencilla', "McDonald's", U, [250, 12, 31, 9], [], 'mcdonalds'),
  C('mc-cheeseburger', 'Hamburguesa con queso', "McDonald's", U, [300, 15, 32, 13], [], 'mcdonalds cheeseburger'),
  C('mc-mcpollo', 'McPollo', "McDonald's", U, [400, 14, 39, 21], [], 'mcdonalds mcchicken'),
  C('mc-nuggets10', 'McNuggets (10 piezas)', "McDonald's", POR, [410, 23, 25, 24], [], 'mcdonalds nuggets'),
  C('mc-papas-m', 'Papas a la francesa medianas', "McDonald's", POR, [320, 5, 43, 15], [], 'mcdonalds papas'),
  C('mc-papas-g', 'Papas a la francesa grandes', "McDonald's", POR, [480, 7, 65, 23], [], 'mcdonalds papas'),
  C('mc-mcflurry', 'McFlurry Oreo regular', "McDonald's", POR, [510, 12, 80, 16], [], 'mcdonalds helado'),
  C('mc-hotcakes', 'Hotcakes (3) con mantequilla y miel', "McDonald's", POR, [580, 9, 101, 15], [], 'mcdonalds desayuno'),
  C('cj-famous-star', 'Famous Star con queso', "Carl's Jr.", U, [670, 29, 56, 37], [], 'hamburguesa carls'),
  C('cj-western', 'Western Bacon Cheeseburger', "Carl's Jr.", U, [760, 31, 72, 37], [], 'hamburguesa carls'),
  C('cj-papas-m', 'Papas medianas', "Carl's Jr.", POR, [430, 6, 55, 20], [], 'carls papas'),
  C('costco-pizza-pep', 'Pizza de pepperoni, rebanada', 'Costco', U, [700, 33, 67, 32], [], 'pizza costco food court'),
  C('costco-pizza-queso', 'Pizza de queso, rebanada', 'Costco', U, [700, 37, 72, 28], [], 'pizza costco'),
  C('costco-hotdog', 'Hot dog con pan', 'Costco', U, [570, 24, 46, 33], [], 'hotdog costco'),
  C('costco-pollo', 'Pollo rostizado (carne con piel)', 'Costco', G, [200, 23, 1, 11], [['pieza de pechuga (150 g)', 150]], 'pollo rostizado'),
  C('sbx-latte-g', 'Latte grande (leche semidescremada)', 'Starbucks', POR, [190, 13, 19, 7], [], 'cafe cafeteria latte'),
  C('sbx-capuccino-g', 'Cappuccino grande (leche semidescremada)', 'Starbucks', POR, [140, 9, 14, 5], [], 'cafe cafeteria'),
  C('sbx-americano', 'Americano', 'Starbucks', POR, [15, 1, 3, 0], [], 'cafe cafeteria'),
  C('sbx-frappe-moka-g', 'Frappuccino moka grande con crema batida', 'Starbucks', POR, [410, 6, 62, 15], [], 'cafe frappe cafeteria'),
  C('cafe-pan-dulce', 'Panqué / muffin de cafetería', '', U, [420, 6, 55, 20], [], 'muffin cafeteria panque'),

  // ---------- Bebidas ----------
  D('coca', 'Coca-Cola regular', 'Coca-Cola', ML, [42, 0, 10.6, 0], [['lata (355 ml)', 355], ['botella (600 ml)', 600]], 'refresco coca cola'),
  D('coca-sin-azucar', 'Coca-Cola sin azúcar', 'Coca-Cola', ML, [0, 0, 0, 0], [['lata (355 ml)', 355], ['botella (600 ml)', 600]], 'refresco light zero'),
  D('refresco-sabor', 'Refresco de sabor (promedio)', '', ML, [45, 0, 11.5, 0], [['lata (355 ml)', 355], ['botella (600 ml)', 600]], 'refresco jarritos sprite fanta pepsi'),
  D('jugo-naranja', 'Jugo de naranja natural', '', ML, [45, 0.7, 10.4, 0.2], [['vaso (250 ml)', 250]], 'jugo'),
  D('horchata', 'Agua de horchata', '', ML, [60, 0.4, 13, 0.6], [['vaso (500 ml)', 500]], 'agua fresca'),
  D('jamaica', 'Agua de jamaica endulzada', '', ML, [35, 0, 9, 0], [['vaso (500 ml)', 500]], 'agua fresca'),
  D('te-frio', 'Té helado embotellado', '', ML, [30, 0, 7.5, 0], [['botella (600 ml)', 600]], 'te lipton fuze'),
  D('bebida-energetica', 'Bebida energética', '', ML, [45, 0, 11, 0], [['lata (355 ml)', 355], ['lata (473 ml)', 473]], 'red bull monster'),
  D('cerveza', 'Cerveza clara', '', ML, [43, 0.5, 3.6, 0], [['lata (355 ml)', 355]], 'chela'),
  D('agua', 'Agua natural', '', ML, [0, 0, 0, 0], [['taza (240 ml)', 240], ['vaso (500 ml)', 500]], ''),

  // ---------- Botanas ----------
  S('palomitas-aire', 'Palomitas naturales (de aire)', '', G, [387, 13, 78, 4.5], [['taza', 8]], 'palomitas'),
  S('palomitas-micro', 'Palomitas de microondas con mantequilla', '', G, [535, 7, 57, 31], [['taza', 11], ['bolsa (80 g)', 80]], 'palomitas act ii'),
  S('palomitas-cine', 'Palomitas de cine con mantequilla', '', G, [550, 7, 55, 34], [['taza', 11], ['mediana (aprox. 110 g)', 110]], 'palomitas cinepolis cinemex'),
  S('papitas', 'Papas fritas de bolsa', 'Sabritas', G, [536, 6.5, 52, 34], [['bolsa (45 g)', 45]], 'papitas sabritas'),
  S('doritos', 'Totopos sabor queso', 'Doritos', G, [500, 7, 60, 26], [['bolsa (62 g)', 62]], 'doritos'),
];

export const MX_SOURCE_LABEL = 'Referencia MacroTrack';

export function mxToDraft(m: MxFood): FoodDraft {
  return {
    source: 'mx',
    sourceId: m.slug,
    name: m.name,
    brand: m.brand,
    baseAmount: m.baseAmount,
    baseUnit: m.baseUnit,
    kcal: m.kcal,
    protein: m.protein,
    carbs: m.carbs,
    fat: m.fat,
    measures: m.measures,
    tags: [],
    favorite: 0,
    category: '',
  };
}

export const mxBySlug = (slug: string) => MX_FOODS.find((m) => m.slug === slug);
