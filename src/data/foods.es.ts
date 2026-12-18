// Traducción propia de nombres, medidas y palabras de búsqueda. El USDA solo publica en inglés.
// Aquí no hay ningún valor nutricional: las cifras salen siempre de foods.json.

/** fdcId | nombre en español */
const NAMES = `
2646170|Pechuga de pollo sin piel, cruda
171477|Pechuga de pollo sin piel, asada al horno
171075|Pechuga de pollo con piel, asada al horno
2727569|Pechuga de pollo con piel, cruda
2646171|Muslo (contramuslo) de pollo sin piel, crudo
172388|Muslo (contramuslo) de pollo sin piel, asado al horno
2727567|Muslo (contramuslo) de pollo con piel, crudo
173625|Muslo (contramuslo) de pollo con piel, asado al horno
2727566|Pierna (muslito) de pollo con piel, cruda
172376|Pierna (muslito) de pollo sin piel, asada al horno
173612|Pierna (muslito) de pollo con piel, asada al horno
173619|Pierna pernil de pollo sin piel, cruda
172380|Pierna pernil de pollo sin piel, asada al horno
173617|Pierna pernil de pollo con piel, asada al horno
2727568|Ala de pollo con piel, cruda
173630|Ala de pollo con piel, asada al horno
171116|Pollo molido, crudo
171117|Pollo molido, cocido en sartén
171060|Hígado de pollo, crudo
171061|Hígado de pollo, cocido
171119|Patas de pollo, hervidas
171098|Pechuga de pavo sin piel, cruda
171496|Pechuga de pavo sin piel, asada al horno
172850|Pavo molido 93 % magro, crudo
172851|Pavo molido 93 % magro, cocido en sartén
168652|Carne de res molida 70 % magra, cruda
169473|Carne de res molida 70 % magra, cocida en sartén
174036|Carne de res molida 80 % magra, cruda
171799|Carne de res molida 80 % magra, cocida en sartén
171796|Carne de res molida 85 % magra, cruda
174034|Carne de res molida 85 % magra, cocida en sartén
174030|Carne de res molida 90 % magra, cruda
171794|Carne de res molida 90 % magra, cocida en sartén
171790|Carne de res molida 95 % magra, cruda
174028|Carne de res molida 95 % magra, cocida en sartén
171797|Carne de hamburguesa de res 80 % magra, asada
174776|Falda de res (flank), magra, cruda
174774|Falda de res (flank), magra, asada
168607|Pecho de res (brisket), magro, crudo
170612|Pecho de res (brisket), magro, cocido a fuego lento
171767|Lomo fino de res (solomillo), magro, crudo
171811|Lomo fino de res (solomillo), magro, asado
174055|Sirloin de res (top sirloin), magro, crudo
168634|Sirloin de res (top sirloin), magro, asado
172143|Ribeye de res (ojo de bife), magro, crudo
172142|Ribeye de res (ojo de bife), magro, a la parrilla
172164|Ribeye de res (ojo de bife) con grasa, a la parrilla
171757|Bistec de res de cadera (top round), magro, crudo
171815|Bistec de res de cadera (top round), magro, asado
174049|Muchacho redondo de res (eye of round), magro, crudo
171809|Muchacho redondo de res (eye of round), magro, asado
173383|Costilla de res, magra, cocida a fuego lento
169451|Hígado de res, crudo
168627|Hígado de res, frito en sartén
170196|Lengua de res, cruda
170598|Lengua de res, cocida
170599|Callo (mondongo) de res, crudo
174769|Callo (mondongo) de res, cocido
168625|Corazón de res, crudo
169448|Corazón de res, cocido
174370|Cordero molido, crudo
172544|Cordero molido, asado
175290|Ternera molida, cruda
168249|Lomo fino de cerdo (solomillo), magro, crudo
168250|Lomo fino de cerdo (solomillo), magro, asado al horno
167818|Lomo de cerdo con grasa, crudo
167821|Lomo de cerdo con grasa, asado al horno
167839|Chuleta de cerdo sin hueso, cruda
167887|Chuleta de cerdo sin hueso, frita en sartén
168238|Chuleta de cerdo con hueso, cruda
168292|Chuleta de cerdo con hueso, frita en sartén
168222|Pernil de cerdo con grasa, crudo
168223|Pernil de cerdo con grasa, asado al horno
167853|Costilla de cerdo, cruda
173864|Jamón de cerdo en tajadas
168092|Jamón de pavo extra magro en tajadas
2759004|Jamón de pechuga de pollo en tajadas
172941|Pechuga de pavo en tajadas (embutido)
172013|Mortadela tipo bologna de res y cerdo
174573|Mortadela de res y cerdo
174582|Salami seco de cerdo y res
174575|Pepperoni en tajadas
323121|Salchicha de res tipo frankfurt
171624|Salchicha de pollo tipo frankfurt
171625|Salchicha de pavo tipo frankfurt
172942|Salchicha viena enlatada
173859|Chorizo de cerdo, crudo
746781|Chorizo de cerdo, cocido en sartén
171618|Morcilla (salchicha de sangre)
171619|Salchicha bockwurst de cerdo y ternera, cruda
2684441|Salmón atlántico de cultivo, crudo
175168|Salmón atlántico de cultivo, cocido
2684440|Salmón rojo salvaje, crudo
173692|Salmón rojo salvaje, cocido
175176|Tilapia (mojarra), cruda
175177|Tilapia (mojarra), cocida
175165|Bagre de cultivo, crudo
175166|Bagre de cultivo, cocido
171955|Bacalao atlántico, crudo
171956|Bacalao atlántico, cocido
173717|Trucha arcoíris de cultivo, cruda
173718|Trucha arcoíris de cultivo, cocida
173698|Pargo, crudo
173699|Pargo, cocido
175159|Atún fresco de aleta amarilla, crudo
172006|Atún fresco de aleta amarilla, cocido
173709|Atún en agua enlatado, escurrido
173708|Atún en aceite enlatado, escurrido
175139|Sardinas en aceite enlatadas, escurridas
175140|Sardinas en salsa de tomate enlatadas, escurridas
174194|Anguila, cocida
174188|Caviar
173702|Surimi (palitos de cangrejo)
175179|Camarón, crudo
175180|Camarón, cocido
174209|Langosta, cocida
174205|Cangrejo, cocido
174223|Calamar, crudo
171982|Calamar, frito
174218|Pulpo, crudo
174249|Pulpo, cocido
174216|Mejillones, crudos
174217|Mejillones, cocidos
174214|Almejas, crudas
174219|Ostras, crudas
748967|Huevo entero, crudo
173424|Huevo duro (cocido)
173423|Huevo frito
172187|Huevos revueltos
172185|Omelette (tortilla de huevo)
172186|Huevo pochado (escalfado)
747997|Clara de huevo, cruda
748236|Yema de huevo, cruda
172191|Huevo de codorniz, crudo
746782|Leche entera
746778|Leche semidescremada (2 % grasa)
746772|Leche baja en grasa (1 % grasa)
746776|Leche descremada
170876|Leche entera en polvo
170877|Leche descremada en polvo
171275|Leche condensada azucarada
171276|Leche evaporada
171278|Leche de cabra
2259793|Yogur natural entero
170886|Yogur natural bajo en grasa
2647437|Yogur natural descremado
2259794|Yogur griego natural entero
170903|Yogur griego natural bajo en grasa
330137|Yogur griego natural descremado
170889|Yogur con fruta, bajo en grasa
2647442|Queso fresco
172224|Queso blanco
328637|Queso cheddar
170845|Queso mozzarella de leche entera
329370|Queso mozzarella semidescremado
170848|Queso parmesano
325036|Queso parmesano rallado
2346384|Queso cottage (requesón) entero
746766|Queso ricotta entero
2346385|Queso crema
171241|Queso gouda
2259796|Queso feta
746767|Queso suizo
172175|Queso azul
173435|Queso de cabra
747429|Queso americano (fundido) en tajadas
2346386|Crema de leche (para batir)
2346387|Crema agria
173410|Mantequilla con sal
173430|Mantequilla sin sal
171314|Ghee (mantequilla clarificada)
173461|Arequipe (dulce de leche)
168877|Arroz blanco, crudo
168878|Arroz blanco, cocido
169703|Arroz integral, crudo
169704|Arroz integral, cocido
2346396|Avena en hojuelas
2346397|Avena cortada (steel cut)
2261421|Harina de avena
171646|Granola casera
2758998|Espagueti (pasta), crudo
2759000|Espagueti (pasta) integral, crudo
168910|Pasta integral, cocida
168926|Fideos de huevo, cocidos
168874|Quinua, cruda
168917|Quinua, cocida
2710820|Bulgur (trigo partido), crudo
168867|Harina de maíz amarillo (sémola)
2710835|Harina de maíz nixtamalizada (masa harina)
789890|Harina de trigo
168070|Arepa de maíz (de restaurante latino)
167660|Empanada de carne (de restaurante latino)
168067|Tamal de cerdo (de restaurante latino)
167659|Arroz con pollo (de restaurante latino)
168063|Arroz con leche (de restaurante latino)
168071|Buñuelo (de restaurante latino)
2758993|Pan blanco tajado
2758994|Pan integral tajado
2758995|Pan multigrano tajado
172675|Pan francés (baguette)
174928|Pan rallado (miga de pan)
167935|Pan dulce
172796|Pan de hamburguesa o perro caliente
174987|Croissant de mantequilla
167944|Pan de queso
2758997|Tortilla de maíz
167535|Tortilla de harina de trigo
172746|Galletas saladas (saltinas)
171867|Galletas María
174963|Galletas de avena con pasas
172718|Galletas sándwich de chocolate con crema
174992|Dona glaseada
2644283|Lentejas, crudas
172421|Lentejas, cocidas
2644282|Garbanzos, crudos
321358|Hummus
169961|Habichuelas (judías verdes), crudas
169141|Habichuelas (judías verdes), cocidas
170419|Arvejas verdes, crudas
170420|Arvejas verdes, cocidas
170377|Habas verdes, crudas
170378|Habas verdes, cocidas
169283|Edamame (soya verde), cocido
172475|Tofu firme (con sulfato de calcio), crudo
172448|Tofu firme (con nigari)
172449|Tofu suave
173735|Fríjoles negros, cocidos
173734|Fríjoles negros, crudos
175194|Fríjoles rojos, cocidos
173744|Fríjoles rojos, crudos
175200|Fríjoles pintos, cocidos
173750|Fríjoles blancos, cocidos
173757|Garbanzos, cocidos
173801|Garbanzos enlatados, escurridos y enjuagados
174253|Habas lima (pallares), cocidas
169737|Pasta, cocida
167812|Panceta (tocino) de cerdo, cruda
168277|Tocineta, cruda
168322|Tocineta, frita en sartén
169098|Jugo de naranja natural
172237|Vinagre blanco
173469|Vinagre de manzana
172241|Vinagre balsámico
173468|Sal de mesa
172467|Tempeh, cocido
2515376|Maní (cacahuate), crudo
173806|Maní (cacahuate) tostado sin sal
172470|Mantequilla de maní sin sal
2262072|Mantequilla de maní cremosa
2346393|Almendras
2346394|Nueces de nogal
2515374|Marañón (anacardo, nuez de la India), crudo
169421|Marañón (anacardo) tostado con sal
2515379|Pistachos
2515375|Avellanas
2346395|Pecanas (nuez pecana)
2515378|Macadamia
2515373|Nuez de Brasil
170169|Coco fresco
170170|Coco rallado seco sin azúcar
170173|Leche de coco enlatada
170554|Semillas de chía
169414|Semillas de linaza
170150|Semillas de ajonjolí (sésamo)
2515381|Semillas de girasol
2515380|Semillas de calabaza (pepitas)
2262074|Mantequilla de almendras
1105314|Banano (plátano de fruta), maduro
1105073|Banano muy maduro
168215|Plátano verde, crudo
168216|Plátano verde, hervido
168199|Plátano verde, frito (patacón)
169130|Plátano maduro, crudo
169131|Plátano maduro, al horno
168200|Plátano maduro, frito (tajadas)
1750340|Manzana fuji con cáscara
1750341|Manzana gala con cáscara
1750342|Manzana verde con cáscara
1750339|Manzana roja con cáscara
171689|Manzana sin cáscara
746771|Naranja
169105|Mandarina
169097|Naranja (todas las variedades)
169910|Mango
169926|Papaya
2346398|Piña
167765|Sandía (patilla)
746770|Melón
169911|Melón verde (honeydew)
2346409|Fresas
2346411|Arándanos azules
2346410|Frambuesas
173946|Moras
2346412|Uvas rojas
2346413|Uvas verdes
327046|Kiwi
169118|Pera
325430|Durazno (melocotón)
169949|Ciruela
168162|Ciruelas pasas
168164|Uvas pasas
168191|Dátiles medjool
171711|Arándanos azules (todas las variedades)
171722|Arándano rojo
171719|Cerezas
173044|Guayaba
169108|Maracuyá morado (gulupa)
167761|Guanábana
168175|Anón
173953|Chirimoya
167759|Níspero (zapote chico)
167760|Zapote mamey
173043|Uchuva
168176|Feijoa
171715|Carambolo
167763|Tamarindo
169134|Granada
167750|Tuna (fruta del nopal)
173021|Higo (breva), crudo
167746|Limón amarillo sin cáscara
168155|Limón verde (lima)
168156|Zumo de limón verde
167747|Zumo de limón amarillo
174673|Toronja (pomelo)
171697|Albaricoque
327357|Nectarina
2710824|Aguacate hass
171705|Aguacate (todas las variedades)
169094|Aceitunas negras enlatadas
169096|Aceitunas verdes en conserva
170026|Papa con cáscara, cruda
170440|Papa pelada, cocida
170438|Papa cocida con cáscara, solo la pulpa
170093|Papa al horno con cáscara
168555|Puré de papa con leche y mantequilla
170118|Papas a la francesa congeladas, al horno
169985|Yuca, cruda
170071|Ñame, crudo
169308|Malanga (taro), cruda
2346404|Batata (camote), cruda
168483|Batata (camote), al horno
168484|Batata (camote), cocida
1999634|Tomate
170050|Tomate, cocido
321360|Tomate cherry (uva)
1104962|Cebolla blanca, cruda
790577|Cebolla roja, cruda
170005|Cebolla larga (de verdeo), cruda
170001|Cebolla, cocida
1104647|Ajo, crudo
170393|Zanahoria, cruda
170394|Zanahoria, cocida
747447|Brócoli, crudo
169967|Brócoli, cocido
2685573|Coliflor, cruda
170397|Coliflor, cocida
168462|Espinaca, cruda
168463|Espinaca, cocida
2346389|Lechuga romana
2346388|Lechuga iceberg (batavia)
2346391|Lechuga verde crespa
2346406|Pepino cohombro con cáscara
2258590|Pimentón rojo, crudo
2258588|Pimentón verde, crudo
2258589|Pimentón amarillo, crudo
2685568|Calabacín (zucchini), crudo
169292|Calabacín (zucchini), cocido
168448|Ahuyama (calabaza), cruda
168449|Ahuyama (calabaza), cocida
2685577|Berenjena, cruda
2346405|Apio, crudo
2685576|Remolacha, cruda
169146|Remolacha, cocida
2346407|Repollo verde, crudo
169976|Repollo, cocido
2346408|Repollo morado, crudo
323505|Kale (col rizada), crudo
2710823|Espárragos, crudos
1999629|Champiñones blancos, crudos
1999626|Hongo melena de león
1999628|Hongos shiitake
169998|Maíz dulce (mazorca), crudo
169999|Maíz dulce (mazorca), cocido
169997|Cilantro
170416|Perejil
169231|Jengibre
2685575|Coles de Bruselas, crudas
169991|Acelga, cruda
170401|Acelga, cocida
2346402|Papa roja sin cáscara, cruda
170402|Chayote (cidra, guatila), crudo
2710822|Rúgula
170068|Berros
2685574|Col (berza), cruda
169276|Rábano
168576|Jalapeño, crudo
169279|Chucrut enlatado
168571|Nopal, crudo
168558|Pepinillos en vinagre
167714|Palmito, crudo
171413|Aceite de oliva
172336|Aceite de canola
171412|Aceite de coco
171025|Aceite de girasol
171411|Aceite de soya
173573|Aceite de aguacate
171015|Aceite de palma
171401|Manteca de cerdo
171009|Mayonesa
173594|Mayonesa light
173592|Aderezo ranch
169055|Aderezo césar
168556|Salsa de tomate (kétchup)
170054|Salsa de tomate natural enlatada
326698|Mostaza
746777|Salsa mexicana (salsa roja)
174277|Salsa de soya
169640|Miel de abejas
746784|Azúcar blanca
168833|Azúcar morena
169661|Jarabe de arce (maple)
169641|Mermelada
170273|Chocolate negro, 70-85 % cacao
170272|Chocolate negro, 60-69 % cacao
167587|Chocolate con leche
169593|Cacao en polvo sin azúcar
167995|Masmelos (malvaviscos)
169677|Papas fritas de paquete
170246|Crispetas (palomitas) de aire, sin sal
167558|Nachos de maíz (tortilla chips)
170250|Galletas de arroz integral sin sal
167542|Barra de granola dura
173180|Proteína de suero (whey) en polvo
173177|Proteína de suero aislada (whey isolate)
173181|Proteína de soya en polvo
171890|Café negro preparado
171891|Café espresso
173227|Té negro preparado
171917|Té verde preparado
174156|Té de manzanilla
174852|Gaseosa cola
174854|Gaseosa de naranja
173205|Gaseosa lima-limón
174831|Agua de coco
1999631|Bebida de almendras sin azúcar
174832|Bebida de almendras sin azúcar (larga vida)
168746|Cerveza
168749|Cerveza light
173190|Vino tinto
174837|Vino blanco
174817|Ron
174818|Vodka
174819|Whisky
174536|Caldo de pollo
172909|Sopa de pollo con fideos enlatada
`
export const ES_NAMES = new Map<number, string>(
  NAMES.trim().split('\n').map((l) => { const i = l.indexOf('|'); return [Number(l.slice(0, i)), l.slice(i + 1)] }),
)

/** Palabra de búsqueda en español (sin tildes, singular) → palabras inglesas del USDA que la cumplen. */
export const ES_WORDS: Record<string, string[]> = {
  aceite: ['oil'], aceituna: ['olive'], acelga: ['chard'], agua: ['water'], aguacate: ['avocado'], ahumado: ['smoked'], ahumada: ['smoked'],
  ajo: ['garlic'], ajonjoli: ['sesame'], ala: ['wing'], albaricoque: ['apricot'], almendra: ['almond'], anacardo: ['cashew'], apio: ['celery'],
  arandano: ['blueberr', 'cranberr'], arroz: ['rice'], arveja: ['peas'], asado: ['roasted', 'broiled', 'grilled'], asada: ['roasted', 'broiled', 'grilled'],
  atun: ['tuna'], avellana: ['hazelnut'], avena: ['oat'], azucar: ['sugar'], bacalao: ['cod'], bagre: ['catfish'], banano: ['banana'], banana: ['banana'],
  batata: ['sweet potato'], batido: ['shake'], bebida: ['beverage', 'drink'], berenjena: ['eggplant'], blanco: ['white'], blanca: ['white'], brocoli: ['broccoli'],
  cabra: ['goat'], cacahuate: ['peanut'], cafe: ['coffee'], calabacin: ['zucchini'], calabaza: ['pumpkin', 'squash'], calamar: ['squid'], caldo: ['broth'],
  camaron: ['shrimp'], camote: ['sweet potato'], canela: ['cinnamon'], cangrejo: ['crab'], carne: ['beef', 'meat'], cebada: ['barley'], cebolla: ['onion'],
  cerdo: ['pork'], cereal: ['cereal'], cereza: ['cherr'], cerveza: ['beer'], champinon: ['mushroom'], chocolate: ['chocolate'], chorizo: ['chorizo'],
  chuleta: ['chop'], ciruela: ['plum'], clara: ['egg, white', 'egg white'], coco: ['coconut'], cocido: ['cooked', 'boiled'], cocida: ['cooked', 'boiled'], col: ['cabbage', 'collard'], coliflor: ['cauliflower'],
  conejo: ['rabbit'], cordero: ['lamb'], costilla: ['rib'], crema: ['cream'], crudo: ['raw'], cruda: ['raw'], datil: ['date'], descremada: ['nonfat', 'skim', 'fat free'],
  descremado: ['nonfat', 'skim', 'fat free'], dulce: ['sweet', 'candies'], dona: ['doughnut'], durazno: ['peach'], empanizado: ['breaded'], enlatado: ['canned'], ensalada: ['salad'],
  entera: ['whole'], entero: ['whole'], espagueti: ['spaghetti'], esparrago: ['asparagus'], espinaca: ['spinach'], fideo: ['noodle'], frambuesa: ['raspberr'],
  fresa: ['strawberr'], frijol: ['beans'], frito: ['fried'], frita: ['fried'], galleta: ['cookie', 'cracker'], garbanzo: ['chickpea'], gaseosa: ['carbonated', 'soda'], gelatina: ['gelatin'],
  girasol: ['sunflower'], granola: ['granola'], grasa: ['fat'], guayaba: ['guava'], haba: ['broadbean', 'fava'], habichuela: ['beans, snap'], hamburguesa: ['hamburger', 'burger'],
  harina: ['flour'], helado: ['ice cream'], higado: ['liver'], higo: ['fig'], hongo: ['mushroom'], huevo: ['egg'], integral: ['whole wheat', 'whole-wheat', 'whole grain', 'brown'],
  jamon: ['ham'], jengibre: ['ginger'], jugo: ['juice'], langosta: ['lobster'], leche: ['milk'], lechuga: ['lettuce'], lenteja: ['lentil'], limon: ['lemon', 'lime'],
  linaza: ['flaxseed'], lomo: ['loin'], maiz: ['corn'], malvavisco: ['marshmallow'], mandarina: ['tangerine', 'mandarin'], mango: ['mango'], mani: ['peanut'], mantequilla: ['butter'], manzana: ['apple'],
  maracuya: ['passion-fruit', 'passion fruit'], maranon: ['cashew'], margarina: ['margarine'], mariscos: ['mollusk', 'crustacean'], mayonesa: ['mayonnaise'], mejillon: ['mussel'],
  melocoton: ['peach'], melon: ['melon'], mermelada: ['jam'], miel: ['honey'], molida: ['ground'], molido: ['ground'], mora: ['blackberr'], mostaza: ['mustard'], muslo: ['thigh'],
  naranja: ['orange'], nuez: ['walnut', 'nuts'], ostra: ['oyster'], palomita: ['popcorn'], crispeta: ['popcorn'], pan: ['bread', 'rolls', 'bagel'], panela: ['sugar'], papa: ['potato'], papaya: ['papaya'], pasa: ['raisin'],
  pasta: ['pasta', 'macaroni', 'spaghetti', 'noodle'], pastel: ['cake', 'pie'], torta: ['cake'], pato: ['duck'], pavo: ['turkey'], pechuga: ['breast'], pepinillo: ['pickle'], pepino: ['cucumber'], pera: ['pear'],
  perejil: ['parsley'], perro: ['hotdog', 'hot dog', 'frankfurter'], pescado: ['fish'], piel: ['skin'], pierna: ['drumstick', 'leg'], pimenton: ['pepper'], pimienta: ['pepper'], pina: ['pineapple'], pistacho: ['pistachio'],
  pizza: ['pizza'], platano: ['plantain', 'banana'], pollo: ['chicken'], pulpo: ['octopus'], queso: ['cheese'], quinua: ['quinoa'], quinoa: ['quinoa'], rabano: ['radish'], remolacha: ['beet'], repollo: ['cabbage'],
  res: ['beef'], sal: ['salt'], salchicha: ['sausage', 'frankfurter'], salmon: ['salmon'], salsa: ['sauce', 'salsa'], sandia: ['watermelon'], sardina: ['sardine'], semilla: ['seed'], sopa: ['soup'],
  soya: ['soy'], soja: ['soy'], te: ['tea'], ternera: ['veal'], tocineta: ['bacon'], tocino: ['bacon'], tomate: ['tomato'], toronja: ['grapefruit'], tortilla: ['tortilla'], trigo: ['wheat'], trucha: ['trout'],
  uva: ['grape'], vainilla: ['vanilla'], verde: ['green'], verdura: ['vegetable'], vinagre: ['vinegar'], vino: ['wine'], yema: ['egg, yolk', 'egg yolk'], yogur: ['yogurt'], yuca: ['cassava'], zanahoria: ['carrot'], rojo: ['red'], roja: ['red'],
}

const UNITS: [RegExp, string][] = [
  [/\btablespoons?\b|\btbsps?\b/g, 'cucharada'], [/\bteaspoons?\b|\btsps?\b/g, 'cucharadita'], [/\bfl\.? oz\b/g, 'onza líquida'], [/\boz\b/g, 'onza'],
  [/\bcups?\b/g, 'taza'], [/\blbs?\b/g, 'libra'], [/\bslices?\b/g, 'tajada'], [/\bpieces?\b/g, 'pieza'], [/\bfillets?\b/g, 'filete'], [/\bservings?\b/g, 'porción'],
  [/\bpackages?\b/g, 'paquete'], [/\bpackets?\b/g, 'sobre'], [/\bcans?\b/g, 'lata'], [/\bbottles?\b/g, 'botella'], [/\bcontainers?\b/g, 'envase'], [/\bextra large\b/g, 'extragrande'], [/\blarge\b/g, 'grande'],
  [/\bmedium\b/g, 'mediano'], [/\bsmall\b/g, 'pequeño'], [/\bfruits?\b/g, 'fruta'], [/\bsteaks?\b/g, 'bistec'], [/\broasts?\b/g, 'asado entero'], [/\bchops?\b/g, 'chuleta'],
  [/\bdrumsticks?\b/g, 'pierna'], [/\bthighs?\b/g, 'muslo'], [/\bwings?\b/g, 'ala'], [/\bbreasts?\b/g, 'pechuga'], [/\beggs?\b/g, 'huevo'], [/\bcookies?\b/g, 'galleta'], [/\bcrackers?\b/g, 'galleta'],
  [/\bscoops?\b/g, 'medida'], [/\bsticks?\b/g, 'barra'], [/\bbars?\b/g, 'barra'], [/\brolls?\b/g, 'pan'], [/\bleaf\b|\bleaves\b/g, 'hoja'], [/\bpotato(es)?\b/g, 'papa'], [/\bpatty\b|\bpatties\b/g, 'hamburguesa'],
  [/\bcloves?\b/g, 'diente'], [/\bstalks?\b/g, 'tallo'], [/\bspears?\b/g, 'espárrago o tallo'], [/\bheads?\b/g, 'cabeza'], [/\bwhole\b/g, 'entero'], [/\bchopped\b/g, 'picado'], [/\bsliced\b/g, 'en tajadas'],
  [/\bdiced\b/g, 'en cubos'], [/\bcubes?\b|\bcubed\b/g, 'cubo'], [/\bmashed\b/g, 'en puré'], [/\bshredded\b/g, 'desmenuzado'], [/\bgrated\b/g, 'rallado'], [/\braw\b/g, 'crudo'], [/\bcooked\b/g, 'cocido'], [/\bhalves\b/g, 'en mitades'],
  [/\bwith skin\b/g, 'con piel'], [/\bwithout skin\b/g, 'sin piel'], [/\bdia\b/g, 'de diámetro'], [/\blong\b/g, 'de largo'], [/\bcubic inch\b/g, 'pulgada cúbica'], [/\binch(es)?\b/g, 'pulgada'], [/\beach\b|\bitem\b|\bunit\b/g, 'unidad'],
  [/\bapprox\.?\b|\bapproximately\b/g, 'aprox.'], [/\bnlea\b/g, 'estándar de etiqueta'], [/\byields?\b/g, 'rinde'],
]
/** Medida del USDA en español; lo que no está en la lista se queda como lo publica la fuente. */
export const portionEs = (text: string) => UNITS.reduce((t, [re, es]) => t.replace(re, es), text.toLowerCase())
