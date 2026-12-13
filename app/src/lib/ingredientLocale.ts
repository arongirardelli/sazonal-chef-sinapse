// Tradução pt-BR <-> es-419 de nomes/unidades/categorias de ingrediente,
// usada pra fazer a Lista de Compras funcionar em espanhol SEM reescrever
// o motor de consolidação (src/lib/shoppingListBuilder.ts), que é inteiro
// baseado em correspondência de texto em português.
//
// Estratégia: antes de rodar `buildShoppingList`, traduzimos os ingredientes
// de volta pro pt-BR (o motor roda exatamente como sempre rodou, sem
// nenhuma alteração); depois de gerada a lista consolidada (ainda em
// português), traduzimos o resultado pra es-419 pra exibição.
//
// Os dicionários (NAME_ES/UNIT_ES/CATEGORY_ES/PHRASE_ES) são os mesmos
// usados em scripts/tmp-i18n/ pra traduzir recipes.structured_ingredients —
// mantenha os dois em sincronia se adicionar um ingrediente novo ao catálogo.

import type { StructuredIngredient } from '@/types/supabase'
import type { ShoppingList, ShoppingListItem } from './shoppingListBuilder'

export const NAME_ES: Record<string, string> = {
  'Abacate': 'Aguacate', 'Abóbora': 'Calabaza', 'Abóbora cabotiá': 'Calabaza kabocha',
  'Abóbora de pescoço': 'Calabaza alargada', 'Abóbora moranga': 'Zapallo', 'Abobrinha': 'Calabacín',
  'Açafrão da terra': 'Cúrcuma', 'Açafrão da terra (cúrcuma)': 'Cúrcuma', 'Açaí congelado': 'Açaí congelado',
  'Acelga': 'Acelga', 'Acém': 'Paleta (carne)', 'Açúcar': 'Azúcar', 'Açúcar de coco': 'Azúcar de coco',
  'Açúcar de confeiteiro': 'Azúcar glas', 'Açúcar de palma': 'Azúcar de palma', 'Açúcar demerara': 'Azúcar demerara',
  'Açúcar mascavo': 'Azúcar mascabado', 'Adoçante': 'Edulcorante', 'Ágar-ágar em pó': 'Agar-agar en polvo',
  'Água': 'Agua', 'Água gelada': 'Agua fría', 'Água morna': 'Agua tibia', 'Aipo': 'Apio', 'Alcaparras': 'Alcaparras',
  'Alcatra bovina': 'Cuadril (carne)', 'Alecrim': 'Romero', 'Alecrim fresco': 'Romero fresco', 'Alface': 'Lechuga',
  'Alface romana': 'Lechuga romana', 'Alga nori': 'Alga nori', 'Alho': 'Ajo', 'Alho em pó': 'Ajo en polvo',
  'Alho-poró': 'Puerro', 'Ameixa seca': 'Ciruela pasa', 'Amêndoas': 'Almendras', 'Amendoim': 'Maní',
  'Amendoim torrado': 'Maní tostado', 'Amido de milho': 'Maicena', 'Amido de Milho': 'Maicena', 'Arroz': 'Arroz',
  'Arroz agulhinha': 'Arroz de grano largo', 'Arroz arbóreo': 'Arroz arbóreo', 'Arroz bomba': 'Arroz bomba',
  'Arroz branco': 'Arroz blanco', 'Arroz branco cozido': 'Arroz blanco cocido', 'Arroz cozido': 'Arroz cocido',
  'Arroz integral': 'Arroz integral', 'Arroz japonês': 'Arroz japonés', 'Aspargo': 'Espárrago',
  'Aspargos': 'Espárragos', 'Aspargos frescos': 'Espárragos frescos', 'Atum (em água)': 'Atún (en agua)',
  'Atum em lata': 'Atún en lata', 'Atum fresco': 'Atún fresco', 'Aveia em flocos': 'Avena en hojuelas',
  'Aveia em flocos (sem glúten)': 'Avena en hojuelas (sin gluten)', 'Aveia em flocos finos': 'Avena en hojuelas finas',
  'Avocado': 'Aguacate', 'Azeite': 'Aceite de oliva', 'Azeite de dendê': 'Aceite de palma (dendê)',
  'Azeite de oliva': 'Aceite de oliva', 'Azeitona': 'Aceituna', 'Azeitona Kalamata': 'Aceituna Kalamata',
  'Azeitona preta': 'Aceituna negra', 'Azeitona verde': 'Aceituna verde', 'Bacalhau dessalgado': 'Bacalao desalado',
  'Bacalhau dessalgado e desfiado': 'Bacalao desalado y desmenuzado', 'Bacon': 'Tocino', 'Bacon em cubos': 'Tocino en cubos',
  'Bacon em fatias': 'Tocino en lonjas', 'Banana': 'Banana', 'Banana da terra': 'Plátano macho',
  'Banana da terra verde': 'Plátano macho verde', 'Banana nanica': 'Banana', 'Banana-da-terra': 'Plátano macho',
  'Barriga de porco': 'Panceta de cerdo', 'Batata': 'Papa', 'Batata amarela (tipo asterix)': 'Papa amarilla (tipo Asterix)',
  'Batata Asterix': 'Papa Asterix', 'Batata branca': 'Papa blanca', 'Batata doce': 'Camote',
  'Batata em flocos': 'Puré de papa en copos', 'Batata palha': 'Papas en hilo (paja)', 'Batata-doce': 'Camote',
  'Berbere': 'Berbere', 'Berinjela': 'Berenjena', 'Bicarbonato de sódio': 'Bicarbonato de sodio',
  'Bife (coxão mole ou patinho)': 'Bistec (de cuadrada o paleta)', 'Bife de alcatra': 'Bistec de cuadril',
  'Bife de contra-filé': 'Bife de chorizo (lomo)', 'Bife de contrafilé': 'Bife de chorizo (lomo)',
  'Bife de coxão mole': 'Bistec de cuadrada', 'Biomassa de banana verde': 'Biomasa de plátano verde',
  'Biscoito Calipso': 'Galleta Calipso', 'Biscoito Champagne': 'Bizcochos de champán (vainillas)',
  'Biscoito de Arroz': 'Galleta de arroz', 'Biscoito maisena': 'Galleta de maicena', 'Biscoito maizena': 'Galleta de maicena',
  'Biscoito Maizena': 'Galleta de maicena', 'Biscoito sem glúten': 'Galleta sin gluten', 'Bisteca de porco': 'Chuleta de cerdo',
  'Bolacha de água e sal': 'Galletas saladas', 'Brócolis': 'Brócoli', 'Broto de feijão': 'Brotes de soja',
  'Burrata': 'Burrata', 'Cacau em pó': 'Cacao en polvo', 'Cachaça': 'Cachaza', 'Café': 'Café',
  'Caldo de carne': 'Caldo de carne', 'Caldo de frango': 'Caldo de pollo', 'Caldo de legumes': 'Caldo de verduras',
  'Caldo de peixe': 'Caldo de pescado', 'Camarão': 'Camarón', 'Camarão limpo': 'Camarón pelado',
  'Canela em pau': 'Canela en rama', 'Canela em pó': 'Canela en polvo', 'Capeletti de queijo': 'Capeletti de queso',
  'Capeletti sem glúten': 'Capeletti sin gluten', 'Cará': 'Ñame', 'Carne (patinho ou coxão mole)': 'Carne (de paleta o cuadrada)',
  'Carne (patinho)': 'Carne (de paleta)', 'Carne bovina em cubos': 'Carne de res en cubos',
  'Carne bovina moída': 'Carne de res molida', 'Carne em cubos': 'Carne en cubos', 'Carne moída': 'Carne molida',
  'Carne seca': 'Carne seca (cecina)', 'Castanha de caju': 'Anacardo (castaña de cajú)', 'Castanha-do-pará': 'Nuez de Brasil',
  'Cebola': 'Cebolla', 'Cebola pérola': 'Cebolla perla', 'Cebola roxa': 'Cebolla morada', 'Cebolinha': 'Cebollín',
  'Cebolinha picada': 'Cebollín picado', 'Cebolinha verde': 'Cebollín verde', 'Cenoura': 'Zanahoria',
  'Champignon': 'Champiñón', 'Cheiro-verde': 'Perejil y cebollín', 'Cheiro-verde picado': 'Perejil y cebollín picados',
  'Chia': 'Chía', 'Chocolate amargo': 'Chocolate amargo', 'Chocolate em pó': 'Chocolate en polvo',
  'Chocolate granulado': 'Granulado de chocolate', 'Chocolate meio amargo': 'Chocolate semiamargo', 'Chorizo': 'Chorizo',
  'Chouriço (linguiça tipo argentina)': 'Chorizo (tipo argentino)', 'Clara de ovo': 'Clara de huevo',
  'Coco ralado': 'Coco rallado', 'Coco ralado fresco': 'Coco rallado fresco', 'Coentro': 'Cilantro',
  'Coentro em pó': 'Cilantro en polvo', 'Coentro fresco': 'Cilantro fresco', 'Coentro fresco picado': 'Cilantro fresco picado',
  'Cogumelo': 'Hongo', 'Cogumelo Paris': 'Champiñón', 'Cogumelo Portobello': 'Champiñón Portobello',
  'Cogumelos paris': 'Champiñones', 'Cogumelos Paris': 'Champiñones', 'Cogumelos shiitake': 'Hongos shiitake',
  'Cogumelos variados': 'Hongos variados', 'Cominho': 'Comino', 'Cominho em pó': 'Comino en polvo', 'Conhaque': 'Coñac',
  'Contra-filé': 'Bife de chorizo (lomo)', 'Contrafilé bovino': 'Bife de chorizo de res',
  'Contrafilé bovino fino': 'Bife de chorizo de res fino', 'Coração de Alcachofra': 'Corazón de alcachofa',
  'Costela bovina': 'Costilla de res', 'Costela de porco': 'Costilla de cerdo', 'Costelinha de cordeiro': 'Costillitas de cordero',
  'Costelinha de porco': 'Costillitas de cerdo', 'Couve': 'Col rizada (couve)', 'Couve crespa': 'Col rizada crespa',
  'Couve-flor': 'Coliflor', 'Coxa e sobrecoxa de frango': 'Muslo y contramuslo de pollo', 'Cravo-da-índia': 'Clavo de olor',
  'Cream cheese': 'Queso crema', 'Creme azedo': 'Crema agria', 'Creme de castanha de caju': 'Crema de anacardo',
  'Creme de leite': 'Crema de leche', 'Creme de leite fresco': 'Crema de leche fresca', 'Croutons': 'Crutones',
  'Cúrcuma em pó': 'Cúrcuma en polvo', 'Curry em pó': 'Curry en polvo', 'Cuscuz marroquino': 'Cuscús marroquí',
  'Doce de leite': 'Dulce de leche', 'Edamame': 'Edamame', 'Endívia': 'Endivia', 'Endro': 'Eneldo',
  'Erva guascas seca': 'Guascas secas', 'Ervas frescas picadas': 'Hierbas frescas picadas', 'Ervilha': 'Arveja',
  'Espaguete': 'Espagueti', 'Espaguete integral': 'Espagueti integral', 'Espinafre': 'Espinaca',
  'Extrato de baunilha': 'Extracto de vainilla', 'Extrato de tomate': 'Concentrado de tomate', 'Falafel': 'Falafel',
  'Farinha de amêndoas': 'Harina de almendras', 'Farinha de Amêndoas': 'Harina de almendras',
  'Farinha de arroz': 'Harina de arroz', 'Farinha de Arroz': 'Harina de arroz', 'Farinha de aveia': 'Harina de avena',
  'Farinha de coco': 'Harina de coco', 'Farinha de grão-de-bico': 'Harina de garbanzo',
  'Farinha de Grão-de-Bico': 'Harina de garbanzo', 'Farinha de linhaça': 'Harina de linaza',
  'Farinha de mandioca': 'Harina de yuca', 'Farinha de milho': 'Harina de maíz',
  'Farinha de milho amarela': 'Harina de maíz amarilla', 'Farinha de milho pré-cozida': 'Harina de maíz precocida',
  'Farinha de rosca': 'Pan rallado', 'Farinha de rosca sem glúten': 'Pan rallado sin gluten',
  'Farinha de trigo': 'Harina de trigo', 'Farinha de Trigo': 'Harina de trigo', 'Farinha sem glúten': 'Harina sin gluten',
  'Fava de Baunilha': 'Vaina de vainilla', 'Feijão branco': 'Frijol blanco', 'Feijão branco cozido': 'Frijol blanco cocido',
  'Feijão Carioca': 'Frijol pinto (carioca)', 'Feijão cozido': 'Frijol cocido', 'Feijão fradinho': 'Frijol de ojo negro',
  'Feijão preto': 'Frijol negro', 'Feijão preto cozido': 'Frijol negro cocido', 'Feijão vermelho': 'Frijol rojo',
  'Feijão vermelho cozido': 'Frijol rojo cocido', 'Feijão vermelho refogado': 'Frijol rojo sofrito',
  'Fermento biológico seco': 'Levadura seca', 'Fermento em pó': 'Polvo de hornear', 'Filé de frango': 'Filete de pollo',
  'Filé de peixe branco': 'Filete de pescado blanco', 'Filé de peixe branco fresco': 'Filete de pescado blanco fresco',
  'Filé de salmão': 'Filete de salmón', 'Filé de Tilápia': 'Filete de tilapia', 'Filé mignon': 'Filete mignon (solomillo)',
  'Flocão de milho': 'Hojuelas gruesas de maíz', 'Flocos de milho': 'Hojuelas de maíz', 'Folha de arroz': 'Papel de arroz',
  'Folha de bananeira': 'Hoja de plátano', 'Folha de louro': 'Hoja de laurel', 'Folha de Louro': 'Hoja de laurel',
  'Fraldinha': 'Vacío (carne)', 'Frango desfiado': 'Pollo desmenuzado', 'Frango em pedaços': 'Pollo en trozos',
  'Frango inteiro': 'Pollo entero', 'Frutas frescas': 'Frutas frescas', 'Frutas frescas picadas': 'Frutas frescas picadas',
  'Frutas vermelhas': 'Frutos rojos', 'Frutos do mar variados': 'Mariscos variados', 'Fubá': 'Harina de maíz',
  'Fubá Mimoso': 'Harina de maíz fina', 'Fubá para angu': 'Harina de maíz para polenta',
  'Fubá para polenta': 'Harina de maíz para polenta', 'Fumaça líquida': 'Humo líquido', 'Garam Masala': 'Garam masala',
  'Gelatina incolor': 'Gelatina sin sabor', 'Gelatina incolor sem sabor': 'Gelatina sin sabor',
  'Gelatina sem sabor': 'Gelatina sin sabor', 'Geleia de frutas vermelhas': 'Mermelada de frutos rojos',
  'Geleia de pimenta': 'Mermelada de ají', 'Gelo': 'Hielo', 'Gema': 'Yema', 'Gema de ovo': 'Yema de huevo',
  'Gengibre': 'Jengibre', 'Gergelim': 'Sésamo', 'Gergelim branco': 'Sésamo blanco', 'Gergelim preto': 'Sésamo negro',
  'Gochujang': 'Gochujang', 'Goiabada': 'Dulce de guayaba', 'Goma de tapioca': 'Fécula de tapioca',
  'Goma de Tapioca': 'Fécula de tapioca', 'Gotas de chocolate': 'Chispas de chocolate', 'Granola': 'Granola',
  'Grão-de-bico': 'Garbanzo', 'Grão-de-bico cozido': 'Garbanzo cocido', 'Guanciale': 'Guanciale', 'Hortelã': 'Menta',
  'Hortelã fresca': 'Menta fresca', 'Inhame': 'Ñame', 'Iogurte grego': 'Yogur griego', 'Iogurte Grego': 'Yogur griego',
  'Iogurte natural': 'Yogur natural', 'Jaca verde': 'Yaca verde', 'Ketchup': 'Kétchup', 'Laranja': 'Naranja',
  'Legumes picados a gosto': 'Verduras picadas al gusto', 'Leite': 'Leche', 'Leite condensado': 'Leche condensada',
  'Leite condensado de coco': 'Leche condensada de coco', 'Leite de amêndoas': 'Leche de almendras',
  'Leite de aveia': 'Leche de avena', 'Leite de castanhas': 'Leche de frutos secos', 'Leite de coco': 'Leche de coco',
  'Leite integral': 'Leche entera', 'Leite vegetal': 'Leche vegetal', 'Lentilha': 'Lenteja',
  'Lentilha vermelha': 'Lenteja roja', 'Levedura nutricional': 'Levadura nutricional', 'Licor de café': 'Licor de café',
  'Limão': 'Limón', 'Limão siciliano': 'Limón amarillo', 'Limão Taiti': 'Limón', 'Linguiça calabresa': 'Longaniza (tipo calabresa)',
  'Linguiça paio': 'Longaniza (paio)', 'Linguiça toscana': 'Longaniza toscana', 'Linguiça vegetal': 'Longaniza vegetal',
  'Lombo de porco': 'Lomo de cerdo', 'Louro': 'Laurel', 'Lula': 'Calamar', 'Maçã': 'Manzana', 'Maçã verde': 'Manzana verde',
  'Macarrão': 'Fideos', 'Macarrão Caracol': 'Fideos tipo caracol', 'Macarrão de arroz': 'Fideos de arroz',
  'Macarrão para Lámen': 'Fideos para ramen', 'Macarrão para Yakisoba': 'Fideos para yakisoba', 'Maionese': 'Mayonesa',
  'Maionese vegana': 'Mayonesa vegana', 'Maionese vegetal': 'Mayonesa vegetal', 'Mamão': 'Papaya', 'Mamão papaya': 'Papaya',
  'Maminha': 'Colita de cuadril', 'Mandioca': 'Yuca', 'Mandioquinha': 'Arracacha (papa criolla)', 'Manga': 'Mango',
  'Manjericão': 'Albahaca', 'Manjericão fresco': 'Albahaca fresca', 'Manteiga': 'Mantequilla',
  'Manteiga de garrafa': 'Mantequilla clarificada', 'Manteiga derretida': 'Mantequilla derretida',
  'Manteiga gelada': 'Mantequilla fría', 'Manteiga Ghee': 'Ghee (mantequilla clarificada)',
  'Manteiga para untar': 'Mantequilla para untar', 'Manteiga sem sal': 'Mantequilla sin sal',
  'Manteiga vegana': 'Mantequilla vegana', 'Maracujá': 'Maracuyá', 'Margarina vegetal': 'Margarina vegetal',
  'Masa harina (farinha de milho para tortilha)': 'Masa harina (harina de maíz para tortilla)',
  'Massa de pizza': 'Masa de pizza', 'Massa folhada': 'Masa de hojaldre', 'Massa para empanadas': 'Masa para empanadas',
  'Massa para lasanha': 'Masa para lasaña', 'Massa para salteñas (levemente adocicada)': 'Masa para salteñas (ligeramente dulce)',
  'Massa tipo Fettuccine': 'Pasta tipo fettuccine', 'Massa tipo Fusilli': 'Pasta tipo fusilli',
  'Massa tipo Penne': 'Pasta tipo penne', 'Mel': 'Miel', 'Mel ou Agave': 'Miel o agave', 'Melado de cana': 'Melaza de caña',
  'Merengue': 'Merengue', 'Mexilhão': 'Mejillón', 'Milho': 'Maíz', 'Milho verde': 'Maíz (choclo)',
  'Mix de farinhas sem glúten': 'Mezcla de harinas sin gluten', 'Molho Caesar': 'Aderezo César',
  'Molho de peixe': 'Salsa de pescado', 'Molho de soja': 'Salsa de soja', 'Molho de tomate': 'Salsa de tomate',
  'Molho inglês': 'Salsa inglesa', 'Molho Pesto': 'Salsa pesto', 'Molho ponzu': 'Salsa ponzu',
  'Molho shoyu': 'Salsa de soja (shoyu)', 'Morango': 'Fresa', 'Morangos': 'Fresas', 'Mostarda': 'Mostaza',
  'Mostarda Dijon': 'Mostaza Dijon', 'Muçarela de búfala': 'Mozzarella de búfala', 'Muffin Inglês': 'Muffin inglés',
  'Músculo bovino': 'Chambarete de res', 'Mussarela de búfala (bocconcini)': 'Mozzarella de búfala (bocconcini)',
  'Nachos': 'Nachos', 'Nori': 'Nori', 'Noz-moscada': 'Nuez moscada', 'Nozes': 'Nueces', 'Óleo': 'Aceite',
  'Óleo de coco': 'Aceite de coco', 'Óleo de gergelim': 'Aceite de sésamo', 'Óleo de gergelim torrado': 'Aceite de sésamo tostado',
  'Óleo para fritar': 'Aceite para freír', 'Óleo vegetal': 'Aceite vegetal', 'Orégano': 'Orégano',
  'Orégano seco': 'Orégano seco', 'Ovo': 'Huevo', 'Ovo (para pincelar)': 'Huevo (para pincelar)', 'Ovo cozido': 'Huevo cocido',
  'Ovo de codorna': 'Huevo de codorniz', 'Ovo inteiro': 'Huevo entero', 'Ovos': 'Huevos', 'Paleta de cordeiro': 'Paletilla de cordero',
  'Palmito': 'Palmito', 'Palmito pupunha': 'Palmito pupunha', 'Pão': 'Pan', 'Pão amanhecido': 'Pan del día anterior',
  'Pão baguete': 'Baguete', 'Pão de fermentação natural': 'Pan de masa madre', 'Pão de forma': 'Pan de molde',
  'Pão de forma integral': 'Pan de molde integral', 'Pão de forma sem casca': 'Pan de molde sin corteza',
  'Pão de hambúrguer': 'Pan de hamburguesa', 'Pão de ló': 'Bizcocho (pan de yema)', 'Pão Folha (Wrap)': 'Pan tipo wrap',
  'Pão francês': 'Pan francés (bollito)', 'Pão francês ou baguete': 'Pan francés o baguete', 'Pão integral': 'Pan integral',
  'Pão italiano': 'Pan italiano', 'Pão para Hot Dog': 'Pan para hot dog', 'Pão sírio': 'Pan árabe (sirio)',
  'Páprica': 'Pimentón', 'Páprica defumada': 'Pimentón ahumado', 'Páprica doce': 'Pimentón dulce', 'Passas': 'Pasas',
  'Pasta de ají amarillo': 'Pasta de ají amarillo', 'Pasta de amendoim': 'Crema de maní',
  'Pasta de curry amarelo': 'Pasta de curry amarillo', 'Pasta de curry verde': 'Pasta de curry verde',
  'Pasta de missô': 'Pasta de miso', 'Pasta de tamarindo': 'Pasta de tamarindo', 'Peito de frango': 'Pechuga de pollo',
  'Peito de frango cozido e desfiado': 'Pechuga de pollo cocida y desmenuzada', 'Peito de peru': 'Pechuga de pavo',
  'Peito de peru cozido': 'Pechuga de pavo cocida', 'Peito de peru defumado': 'Pechuga de pavo ahumada',
  'Peixe branco (tilápia ou linguado)': 'Pescado blanco (tilapia o lenguado)', 'Peixe inteiro': 'Pescado entero',
  'Pepino': 'Pepino', 'Pequi': 'Pequi', 'Pêssego em calda': 'Durazno en almíbar', 'Picles': 'Encurtidos (pepinillos)',
  'Pimenta amarela': 'Ají amarillo', 'Pimenta calabresa': 'Ají calabresa (hojuelas)', 'Pimenta dedo-de-moça': 'Ají dedo de dama',
  'Pimenta do reino': 'Pimienta negra', 'Pimenta em pó': 'Chile en polvo', 'Pimenta guajillo': 'Chile guajillo',
  'Pimenta jalapeño': 'Chile jalapeño', 'Pimenta síria': 'Mezcla de especias siria', 'Pimentão': 'Pimiento',
  'Pimentão amarelo': 'Pimiento amarillo', 'Pimentão verde': 'Pimiento verde', 'Pimentão vermelho': 'Pimiento rojo',
  'Pistilos de Açafrão': 'Hebras de azafrán', 'Plátano maduro': 'Plátano maduro', 'Plátano verde': 'Plátano verde',
  'Polpa de maracujá': 'Pulpa de maracuyá', 'Polvilho azedo': 'Fécula de yuca agria', 'Polvilho doce': 'Fécula de yuca dulce',
  'Polvilho Doce': 'Fécula de yuca dulce', 'Polvo': 'Pulpo', 'Posta de peixe branco': 'Postas de pescado blanco',
  'Presunto': 'Jamón', 'Presunto cozido': 'Jamón cocido', 'Presunto Parma': 'Jamón de Parma', 'Presunto vegetal': 'Jamón vegetal',
  'Proteína de soja': 'Proteína de soja', 'Psyllium em pó': 'Psyllium en polvo', 'Queijo azul (gorgonzola)': 'Queso azul (gorgonzola)',
  'Queijo branco (tipo minas ou queijo fresco)': 'Queso blanco (fresco)', 'Queijo branco (tipo minas)': 'Queso blanco (fresco)',
  'Queijo cheddar': 'Queso cheddar', 'Queijo coalho': 'Queso coalho (para asar)', 'Queijo Cottage': 'Queso cottage',
  'Queijo de cabra': 'Queso de cabra', 'Queijo Feta': 'Queso feta', 'Queijo fresco': 'Queso fresco',
  'Queijo fresco (tipo minas)': 'Queso fresco', 'Queijo Gorgonzola': 'Queso gorgonzola', 'Queijo gruyère': 'Queso gruyère',
  'Queijo Gruyère': 'Queso gruyère', 'Queijo Mascarpone': 'Queso mascarpone', 'Queijo Minas curado': 'Queso minas curado',
  'Queijo Minas frescal': 'Queso minas fresco', 'Queijo mussarela': 'Queso mozzarella', 'Queijo parmesão': 'Queso parmesano',
  'Queijo parmesão ralado': 'Queso parmesano rallado', 'Queijo Pecorino Romano': 'Queso pecorino romano',
  'Queijo prato': 'Queso tipo prato (semiduro)', 'Queijo provolone': 'Queso provolone', 'Queijo Provolone': 'Queso provolone',
  'Queijo Roquefort': 'Queso Roquefort', 'Queijo suíço': 'Queso suizo', 'Queijo vegano': 'Queso vegano',
  'Queijo vegetal': 'Queso vegetal', 'Quiabo': 'Okra', 'Quinoa': 'Quinua', 'Raspas de laranja': 'Ralladura de naranja',
  'Raspas de limão': 'Ralladura de limón', 'Redução de balsâmico': 'Reducción de balsámico', 'Repolho': 'Repollo',
  'Requeijão cremoso': 'Requesón cremoso', 'Ricota': 'Ricota', 'Rosbife': 'Rosbif', 'Rúcula': 'Rúcula', 'Sagu': 'Sagú',
  'Sal': 'Sal', 'Sal e Orégano': 'Sal y orégano', 'Sal grosso': 'Sal gruesa', 'Sal negro': 'Sal negra', 'Salmão': 'Salmón',
  'Salmão fresco': 'Salmón fresco', 'Salsa fresca': 'Perejil fresco', 'Salsicha': 'Salchicha',
  'Salsicha Vegetariana': 'Salchicha vegetariana', 'Salsinha': 'Perejil', 'Salsinha picada': 'Perejil picado',
  'Sálvia': 'Salvia', 'Sardinha em lata': 'Sardina en lata', 'Semente de abóbora': 'Semilla de calabaza',
  'Semente de chia': 'Semilla de chía', 'Semente de Chia': 'Semilla de chía', 'Shoyu': 'Salsa de soja',
  'Spaghetti': 'Espagueti', 'Sriracha': 'Sriracha', 'Suco de laranja': 'Jugo de naranja', 'Suco de limão': 'Jugo de limón',
  'Suco de maracujá concentrado': 'Jugo de maracuyá concentrado', 'Suco de uva integral': 'Jugo de uva puro',
  'Tahine': 'Tahini', 'Tâmara': 'Dátil', 'Tâmaras': 'Dátiles', 'Tapioca granulada': 'Tapioca granulada',
  'Tofu defumado': 'Tofu ahumado', 'Tofu extra firme': 'Tofu extra firme', 'Tofu firme': 'Tofu firme',
  'Tofu macio': 'Tofu suave', 'Tofu sedoso': 'Tofu sedoso', 'Tomate': 'Tomate', 'Tomate cereja': 'Tomate cherry',
  'Tomate pelado': 'Tomate pelado', 'Tomatilho': 'Tomatillo', 'Tomilho': 'Tomillo', 'Torresmo': 'Chicharrón',
  'Tortilha': 'Tortilla', 'Tortilha de farinha': 'Tortilla de harina', 'Tortilha integral': 'Tortilla integral',
  'Tortilhas de milho': 'Tortillas de maíz', 'Tortilhas de trigo': 'Tortillas de trigo', 'Tortilhas para Tacos': 'Tortillas para tacos',
  'Trigo para quibe': 'Trigo bulgur (para kibbeh)', 'Uva passa': 'Uva pasa', 'Uva-passa': 'Uva pasa', 'Vagem': 'Ejote',
  'Vinagre': 'Vinagre', 'Vinagre balsâmico': 'Vinagre balsámico', 'Vinagre de maçã': 'Vinagre de manzana',
  'Vinagre de vinho tinto': 'Vinagre de vino tinto', 'Vinagre tinto': 'Vinagre tinto', 'Vinho branco': 'Vino blanco',
  'Vinho branco seco': 'Vino blanco seco', 'Vinho Madeira': 'Vino Madeira', 'Vinho tinto': 'Vino tinto',
  'Vinho tinto seco': 'Vino tinto seco', 'Whey protein': 'Proteína de suero (whey protein)', 'Wrap integral': 'Wrap integral',
  'Xarope de guaraná': 'Jarabe de guaraná', 'Zattar': "Za'atar",
}

export const UNIT_ES: Record<string, string> = {
  'g': 'g', 'kg': 'kg', 'ml': 'ml', 'l': 'l', 'L': 'l', 'cm': 'cm',
  'colher de sopa': 'cucharada', 'colheres de sopa': 'cucharadas',
  'colher de chá': 'cucharadita', 'colheres de chá': 'cucharaditas',
  'unidade': 'unidad', 'unidades': 'unidades',
  'unidade grande': 'unidad grande', 'unidades médias': 'unidades medianas',
  'xícara': 'taza', 'xícaras': 'tazas',
  'a gosto': 'al gusto',
  'dente': 'diente', 'dentes': 'dientes',
  'lata': 'lata', 'latas': 'latas',
  'grande': 'grande', 'grandes': 'grandes',
  'pequena': 'pequeña', 'pequenas': 'pequeñas',
  'pequeno': 'pequeño', 'pequenos': 'pequeños',
  'média': 'mediana', 'médias': 'medianas',
  'médio': 'mediano', 'médios': 'medianos',
  'maço': 'manojo', 'maço pequeno': 'manojo pequeño',
  '': '',
  'fatias': 'rebanadas', 'fatia': 'rebanada',
  'fatias grossas': 'rebanadas gruesas', 'fatia grossa': 'rebanada gruesa',
  'folhas': 'hojas', 'folha': 'hoja', 'folhas grandes': 'hojas grandes',
  'pacote': 'paquete', 'pacotes': 'paquetes',
  'ramos': 'ramas', 'ramo': 'rama',
  'filés': 'filetes', 'filé': 'filete', 'filés grandes': 'filetes grandes',
  'gemas': 'yemas', 'gema': 'yema',
  'scoops': 'scoops', 'scoop': 'scoop',
  'espigas': 'mazorcas',
  'maduras': 'maduras', 'maduros': 'maduros', 'maduro': 'maduro',
  'pitada': 'pizca',
  'medida da lata': 'medida de la lata',
  'congelada': 'congelada',
  'talos': 'tallos', 'talo': 'tallo',
  'fio': 'chorrito',
  'pé': 'cabeza', 'pés': 'cabezas',
  'bolinhas': 'bolitas',
  'cubos': 'cubos',
  'opcional': 'opcional',
  'postas': 'postas',
  'vidro': 'frasco',
  'cabeça': 'cabeza',
  'claras': 'claras',
  'cozidos': 'cocidos',
  'disco': 'disco',
  'em cubos, congelada': 'en cubos, congelada',
  'envelope': 'sobre',
  'garrafa': 'botella',
  'mão cheia': 'puñado', 'mãos cheias': 'puñados',
  'medalhões': 'medallones',
  'pedaço pequeno': 'trozo pequeño',
  'raminhos': 'ramitas',
  'rodelas': 'rodajas',
  'sachê': 'sobre',
}

export const CATEGORY_ES: Record<string, string> = {
  'Bebidas': 'Bebidas',
  'Carnes e Peixes': 'Carnes y Pescados',
  'Hortifruti': 'Frutas y Verduras',
  'Laticínios': 'Lácteos',
  'Laticínios e Frios': 'Lácteos y Fiambres',
  'Mercearia': 'Abarrotes',
}

// Descritores de preparo ("picado", "ralado", "a gosto"...) e unidades
// dentro de texto livre — usado pra traduzir o `displayText` que o
// shoppingListBuilder monta sozinho (ex.: "Cebola – 300g (aprox. 2 unidades)").
export const PHRASE_ES: Record<string, string> = {
  'colher (sopa)': 'cucharada', 'colher (chá)': 'cucharadita',
  'colheres (sopa)': 'cucharadas', 'colheres (chá)': 'cucharaditas',
  'para untar a frigideira': 'para engrasar la sartén', 'a frigideira': 'la sartén',
  'extra virgem': 'extra virgen', 'para assar': 'para asar', 'para a farofa': 'para la farofa',
  'para o pão': 'para el pan', 'em peça': 'en pieza', 'em peca': 'en pieza', 'peça': 'pieza',
  'em lâminas': 'en láminas', 'em buquês': 'en floretes',
  'em grãos, moída grosseiramente': 'en grano, molida gruesa',
  'preta em grãos, moída grosseiramente': 'en grano, molida gruesa',
  'em grãos': 'en grano', 'moída grosseiramente': 'molida gruesa', 'caixinha': 'cajita',
  'ou padrão': 'o estándar', 'padrão (meia cura)': 'estándar (semicurado)', 'padrão': 'estándar',
  'meia cura': 'semicurado', 'cascão em barra': 'en barra', 'em barra': 'en barra', 'japonês': 'japonés',
  'ou outro': 'u otro', 'amêndoas': 'almendras', 'amêndoa': 'almendra', 'versão vegana': 'versión vegana',
  'versão': 'versión', 'de sua preferência': 'de su preferencia', 'idealmente tailandês': 'idealmente tailandesa',
  'cabotiá ou pescoço': 'kabocha o alargada', 'ou muçarela': 'o mozzarella', 'muçarela': 'mozzarella',
  'em temperatura ambiente': 'a temperatura ambiente', 'cozida e espremida': 'cocida y triturada',
  'cozido e espremido': 'cocido y triturado', 'e desfiado': 'y desmenuzado', 'e desfiada': 'y desmenuzada',
  'espremida': 'exprimida', 'espremido': 'exprimido', 'castanha ou amêndoa': 'anacardo o almendra',
  'castanha': 'anacardo',
  'cozido e desfiado': 'cocido y desmenuzado', 'cozida e desfiada': 'cocida y desmenuzada',
  'cozido e amassado': 'cocido y triturado', 'cozida e amassada': 'cocida y triturada',
  'cozido e escorrido': 'cocido y escurrido', 'ralada e espremida': 'rallada y exprimida',
  'dessalgada e desfiada': 'desalada y desmenuzada', 'dessalgado e desfiado': 'desalado y desmenuzado',
  'picado a gosto': 'picado al gusto', 'picada a gosto': 'picada al gusto',
  'fresca picada a gosto': 'fresca picada al gusto', 'fresco picada a gosto': 'fresco picado al gusto',
  'e pimenta do reino a gosto': 'y pimienta negra al gusto', 'e pimenta-do-reino a gosto': 'y pimienta negra al gusto',
  'e pimenta a gosto': 'y pimienta al gusto', 'e sal a gosto': ', sal al gusto',
  'e noz-moscada a gosto': 'y nuez moscada al gusto', 'ralada na hora a gosto': 'rallada al momento al gusto',
  'ralado na hora': 'rallado al momento', 'ralada na hora': 'rallada al momento', 'na hora': 'al momento',
  'grande picada': 'grande picada', 'pequena picada': 'pequeña picada', 'média picada': 'mediana picada',
  'media picada': 'mediana picada', 'pequena bem picada': 'pequeña bien picada', 'picada bem fina': 'picada bien fina',
  'picado bem fino': 'picado bien fino', 'bem picada': 'bien picada', 'bem picado': 'bien picado',
  'picada fina': 'picada fina', 'picado fino': 'picado fino', 'fatiado fino': 'fileteado fino',
  'grande em rodelas': 'grande en rodajas', 'grande em cubos': 'grande en cubos',
  'grande em petalas': 'grande en pétalas', 'grande em pétalas': 'grande en pétalas',
  'pequena em cubos': 'pequeña en cubos', 'pequeno sem sementes picado': 'pequeño sin semillas picado',
  'medio em cubos': 'mediano en cubos', 'médio em cubos': 'mediano en cubos',
  'medias em cubos': 'medianas en cubos', 'médias em cubos': 'medianas en cubos',
  'medias em palitos': 'medianas en palitos', 'médias em palitos': 'medianas en palitos',
  'em rodelas grossas': 'en rodajas gruesas', 'em rodelas finas': 'en rodajas finas',
  'em pedaços grandes': 'en trozos grandes', 'em cubos de 2cm': 'en cubos de 2cm', 'em rodelas de 1cm': 'en rodajas de 1cm',
  'sem pele e osso': 'sin piel ni hueso', 'sem sementes picados': 'sin semillas picados',
  'sem sementes picado': 'sin semillas picado', 'sem caroço para a base': 'sin semilla para la base',
  'sem caroço': 'sin semilla', 'sem caroco': 'sin semilla', 'sem casca': 'sin cáscara',
  'sem acucar': 'sin azúcar', 'sem açúcar': 'sin azúcar', 'sem sal': 'sin sal', 'sem pele': 'sin piel',
  'crua, demolhada': 'cruda, remojada', 'crua (demolhada)': 'cruda (remojada)',
  'crua (aprox. 1 xícara)': 'cruda (aprox. 1 taza)', 'demolhada': 'remojada',
  'marrom crua': 'marrón cruda', 'marrom cozida': 'marrón cocida',
  'integral, sem acucar': 'entero, sin azúcar', 'integral sem acucar': 'entero sin azúcar',
  'seco, sem acucar': 'seco, sin azúcar', 'inteira, com casca': 'entera, con cáscara',
  'em peça única': 'en pieza única', 'ou músculo em peça única': 'o chambarete en pieza única',
  'cozido (para guarnição)': 'cocido (para guarnición)', 'cozido, sem sal': 'cocido, sin sal',
  'já cozido': 'ya cocido', 'ja cozido': 'ya cocido', 'em lascas, torradas': 'en láminas, tostadas',
  'em lascas': 'en láminas', 'cozida, para o molho branco': 'cocida, para la salsa blanca',
  'media, cozida': 'mediana, cocida', 'média, cozida': 'mediana, cocida',
  'media para o molho branco': 'mediana para la salsa blanca', 'para o molho branco': 'para la salsa blanca',
  '(batata-baroa) descascada': '(arracacha) pelada', '(batata-baroa) cozida e amassada': '(arracacha) cocida y triturada',
  'descascada': 'pelada', 'descascado': 'pelado', ', descascada e em cubos': ', pelada y en cubos',
  'em gomos': 'en gajos', 'em meia-lua': 'en media luna', 'em floretes': 'en floretes', 'em tiras': 'en tiras',
  'em palitos': 'en bastones', 'em pedacos': 'en trozos', 'em pedaços': 'en trozos',
  'em cubos, congelada': 'en cubos, congelada', 'em cubos': 'en cubos', 'em rodelas': 'en rodajas',
  'em fatias': 'en rebanadas', 'em flocos': 'en hojuelas', 'em conserva': 'en conserva',
  'em po': 'en polvo', 'em pó': 'en polvo', 'de confeiteiro': 'glas',
  'fatiadas finamente': 'fileteadas finamente', 'grandes fatiadas': 'grandes fileteadas',
  'grande fatiada': 'grande fileteada', 'fatiados finos': 'fileteados finos', 'fatiados': 'fileteados',
  'fatiadas': 'fileteadas', 'fatiada': 'fileteada', 'fatiado': 'fileteado',
  'picados': 'picados', 'picadas': 'picadas', 'picada': 'picada', 'picado': 'picado',
  'amassados': 'machacados', 'amassado': 'machacado', 'ralado': 'rallado', 'ralada': 'rallada',
  'ralados': 'rallados', 'raladas': 'ralladas', 'torrada': 'tostada', 'torradas': 'tostadas',
  'torrado': 'tostado', 'torrados': 'tostados', 'triturado': 'triturado', 'triturada': 'triturada',
  'esfarelado': 'desmenuzado', 'esfarelada': 'desmenuzada', 'derretida': 'derretida', 'derretido': 'derretido',
  'congeladas para a calda': 'congeladas para el almíbar', 'congelados': 'congelados', 'congeladas': 'congeladas',
  'congelado': 'congelado', 'congelada': 'congelada', 'gelada': 'fría', 'gelado': 'frío',
  'quente': 'caliente', 'fervente': 'hirviendo', 'madura': 'madura', 'maduro': 'maduro',
  'maduras': 'maduras', 'maduros': 'maduros', 'crua': 'cruda', 'cru': 'crudo', ', cru': ', crudo',
  'natural': 'natural', 'naturais': 'naturales', 'fresco ralado': 'fresco rallado', 'fresca picada': 'fresca picada',
  'fresco a gosto': 'fresco al gusto', 'fresco para servir': 'fresco para servir', 'fresco e limpo': 'fresco y limpio',
  'frescas': 'frescas', 'frescos': 'frescos', 'fresca': 'fresca', 'fresco': 'fresco',
  'limpo': 'limpio', 'limpa': 'limpia',
  'a gosto (eritritol, stevia)': 'al gusto (eritritol, estevia)', 'a gosto (opcional)': 'al gusto (opcional)',
  '(ou a gosto)': '(o al gusto)', 'a gosto': 'al gusto', '(opcional)': '(opcional)',
  'para decorar (opcional)': 'para decorar (opcional)', 'para servir (opcional)': 'para servir (opcional)',
  'para decorar': 'para decorar', 'para servir': 'para servir', 'para polvilhar': 'para espolvorear',
  'para untar': 'para untar', 'para fritar': 'para freír', 'para empanar': 'para empanizar',
  'para a base': 'para la base', 'para o molho': 'para la salsa', 'para a massa': 'para la masa',
  'para a calda': 'para el almíbar', 'para o recheio': 'para el relleno', 'para cobertura': 'para la cobertura',
  'para o pesto': 'para el pesto', 'para o bechamel': 'para la bechamel', 'para o purê': 'para el puré',
  'para as batatas': 'para las papas', 'para cozinhar o macarrão': 'para cocinar la pasta',
  'para canjica': 'para el mote', 'para cuscuz': 'para cuscús', 'para a bolonhesa': 'para la boloñesa',
  'para a cor do molho': 'para el color de la salsa', 'para chantilly': 'para chantillí',
  'para o chantilly': 'para el chantillí', 'para guarnição': 'para guarnición',
  'com a conserva': 'con su líquido de conserva',
  '(para chantilly)': '(para chantillí)', '(para cobertura)': '(para la cobertura)',
  '(para recheio)': '(para el relleno)', '(para maionese)': '(para la mayonesa)',
  '(para culinária)': '(para cocinar)', '(para guarnicao)': '(para guarnición)',
  '(suco)': '(jugo)', '(polpa)': '(pulpa)', '(35% gordura)': '(35% de grasa)',
  '(70% cacau)': '(70% cacao)', '(50% cacau)': '(50% cacao)', '(800g)': '(800g)', '(2 unidades)': '(2 unidades)',
  '(aproximadamente)': '(aproximadamente)', '(aprox. 1 pequena)': '(aprox. 1 pequeña)',
  '(aprox. 2 médias)': '(aprox. 2 medianas)', '(aprox. 1 colher de sopa)': '(aprox. 1 cucharada)',
  '(aprox. 3 colheres de sopa)': '(aprox. 3 cucharadas)', '(de lata)': '(de lata)', '(charque)': '(charqui)',
  '(moyashi)': '(moyashi)', '(kala namak)': '(kala namak)', '(panko é ideal)': '(el panko es ideal)',
  '(panko)': '(panko)', '(pasta de gergelim)': '(pasta de sésamo)', '(xilitol ou eritritol)': '(xilitol o eritritol)',
  '(ou maple syrup)': '(o miel de maple)', '(ou agave)': '(o agave)', '(ou de soja)': '(o de soja)',
  '(ou de garrafa) para servir': '(o clarificada) para servir', '(ou mussarela)': '(o mozzarella)',
  '(ou vegetal)': '(o vegetal)', '(ou sem sabor)': '(o sin sabor)', '(cordeiro ou bovina)': '(cordero o de res)',
  '(acém, músculo)': '(paleta, chambarete)', '(tipo asterix)': '(tipo Asterix)',
  '(demerara ou de coco)': '(demerara o de coco)', '(preferencialmente sem lactose)': '(preferentemente sin lactosa)',
  '(preferencialmente grego)': '(preferentemente griego)', '(sem ovos se preferir vegano)': '(sin huevo si prefiere vegano)',
  '(sem gluten, se preferir)': '(sin gluten, si prefiere)', 'sabor baunilha ou morango': 'sabor vainilla o fresa',
  'sabor baunilha (ou sem sabor)': 'sabor vainilla (o sin sabor)', 'sabor baunilha': 'sabor vainilla',
  'sabor chocolate': 'sabor chocolate', 'dourada': 'dorada', 'cristal': 'cristal', 'refinado': 'refinada',
  'refinada': 'refinada', 'instantâneo': 'instantánea', 'instantaneo': 'instantánea', 'pronto': 'listo',
  'pronta': 'lista', 'caseiro': 'casero', 'caseira (ou de boa qualidade)': 'casera (o de buena calidad)',
  'caseira': 'casera', 'cremoso': 'cremoso', 'pequenas': 'pequeñas', 'pequeno': 'pequeño', 'pequena': 'pequeña',
  'grandes': 'grandes', 'grande': 'grande', 'media': 'mediana', 'média': 'mediana', 'medio': 'mediano',
  'médio': 'mediano', 'medios': 'medianos', 'médios': 'medianos', 'integral': 'integral', 'finos': 'finos',
  'fina': 'fina', 'agulhinha': 'de grano largo', 'japones grande': 'japonés grande', 'palmer madura': 'Palmer madura',
  'prata congelada': 'tipo banana congelada', 'nanicas maduras': 'maduras', 'inteiros': 'enteros', 'inteiras': 'enteras',
  'inteiro': 'entero', 'inteira': 'entera', 'sem sabor': 'sin sabor', 'sem gordura': 'sin grasa',
  'sem gluten': 'sin gluten', 'sem glúten': 'sin gluten', 'sem lactose': 'sin lactosa', 'com casca': 'con cáscara',
  'com pele': 'con piel', 'aproximadamente': 'aproximadamente', 'aprox.': 'aprox.',
  // vocabulário específico dos textos que o próprio shoppingListBuilder monta
  'Cru': 'Crudo', 'unidades': 'unidades', 'unidade': 'unidad',
  'morango, banana, manga': 'fresa, banana, mango',
  'coxa e sobrecoxa': 'muslo y contramuslo',
}

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const LETTER = 'A-Za-zÀ-ÿ'

const COMBINED: Record<string, string> = { ...UNIT_ES, ...PHRASE_ES }
const COMBINED_KEYS = Object.keys(COMBINED)
  .filter(k => k.trim().length > 0)
  .filter(k => k.toLowerCase() !== String(COMBINED[k]).toLowerCase())
  .sort((a, b) => b.length - a.length)
const COMBINED_CI = buildCaseInsensitiveIndex(COMBINED)
// Passe único (não N regexes sequenciais): substituir chave por chave numa
// mesma string mutável deixa o resultado de uma substituição vulnerável a
// ser recapturado por uma chave mais curta processada depois — ex.: "Cacau
// em pó" -> "Cacao en polvo" (correto), mas o "polvo" recém-escrito bate de
// novo com a entrada curta 'Polvo' (= "pulpo"/polvo o marisco) e vira "Cacao
// en Pulpo". Com alternation + replacer, cada trecho do texto é consumido
// no máximo uma vez.
const COMBINED_RE = new RegExp(`(?<![${LETTER}])(${COMBINED_KEYS.map(escapeRegExp).join('|')})(?![${LETTER}])`, 'gi')

function applyPhraseDict(text: string): string {
  if (COMBINED_KEYS.length === 0) return text
  return text.replace(COMBINED_RE, (match) => lookupCI(COMBINED, COMBINED_CI, match) ?? match)
}

// Mapas reversos es-419 -> pt-BR (primeira ocorrência na ordem de definição
// acima "ganha" — geralmente é a forma mais simples/canônica do ingrediente).
function buildReverse(dict: Record<string, string>): Record<string, string> {
  const rev: Record<string, string> = {}
  for (const [pt, es] of Object.entries(dict)) {
    if (!(es in rev)) rev[es] = pt
  }
  return rev
}
const NAME_PT = buildReverse(NAME_ES)
const UNIT_PT = buildReverse(UNIT_ES)
const CATEGORY_PT = buildReverse(CATEGORY_ES)

// A casing do que chega (nome/unidade/categoria de ingrediente, seja vindo
// do banco ou do próprio shoppingListBuilder) varia (ex.: "Molho pesto" vs.
// a chave "Molho Pesto" do dicionário) — busca sem diferenciar caixa, mas
// sempre devolve o valor com a grafia correta do dicionário.
function buildCaseInsensitiveIndex(dict: Record<string, string>): Record<string, string> {
  const idx: Record<string, string> = {}
  for (const [k, v] of Object.entries(dict)) {
    const lower = k.toLowerCase()
    if (!(lower in idx)) idx[lower] = v
  }
  return idx
}
function lookupCI(dict: Record<string, string>, index: Record<string, string>, key: string | undefined | null): string | undefined {
  if (!key) return undefined
  return dict[key] ?? index[key.toLowerCase()]
}
const NAME_ES_CI = buildCaseInsensitiveIndex(NAME_ES)
const NAME_PT_CI = buildCaseInsensitiveIndex(NAME_PT)
const UNIT_ES_CI = buildCaseInsensitiveIndex(UNIT_ES)
const UNIT_PT_CI = buildCaseInsensitiveIndex(UNIT_PT)
const CATEGORY_ES_CI = buildCaseInsensitiveIndex(CATEGORY_ES)
const CATEGORY_PT_CI = buildCaseInsensitiveIndex(CATEGORY_PT)

// Nomes ordenados do mais longo pro mais curto, pra evitar que um nome
// mais curto (ex.: "Queijo parmesão") case antes de um mais específico.
// Passe único (mesma razão do COMBINED_RE acima): um nome já traduzido
// (ex.: "Polvo" -> "Pulpo") não pode virar entrada pra outra chave mais
// curta bater por acidente num resultado que nem é mais português.
const NAME_KEYS = Object.keys(NAME_ES).sort((a, b) => b.length - a.length)
const NAME_RE = new RegExp(`(?<![${LETTER}])(${NAME_KEYS.map(escapeRegExp).join('|')})(?![${LETTER}])`, 'gi')

/**
 * Traduz o `displayText` final (já com quantidades consolidadas, ex.:
 * "Cebola – 450g (aprox. 3 unidades)") pra es-419. O texto é sempre montado
 * pelo shoppingListBuilder como `${item.name} – ...`, exceto por ~10 casos
 * especiais que usam um prefixo literal diferente do campo `name` (ex.:
 * "Alga nori", "Pão Folha (Wrap)", "Frutas frescas (morango, banana,
 * manga...)") — por isso a substituição roda sobre o texto inteiro (nomes
 * conhecidos primeiro, depois o dicionário de frases/unidades), em vez de
 * depender só do campo `name` do item.
 */
function translateDisplayText(displayText: string): string {
  let s = displayText.replace(NAME_RE, (match) => lookupCI(NAME_ES, NAME_ES_CI, match) ?? match)
  s = applyPhraseDict(s)
  return s.replace(/\s+/g, ' ').trim()
}

/**
 * Traduz os ingredientes de volta pro pt-BR, só pra alimentar o
 * `buildShoppingList` — que é 100% baseado em correspondência de texto em
 * português e não deve ser tocado.
 *
 * Roda incondicionalmente (não só quando `locale !== 'pt-BR'`): o
 * `shopping_source` é um cache gravado por `refresh_menu_shopping_source`
 * no idioma que estava ativo *no momento do último "Guardar Menú"* — não
 * necessariamente o idioma exibido agora. Se o usuário salvou em es-419 e
 * depois trocou a exibição pra pt-BR (ou vice-versa), o cache fica
 * "desalinhado" do `locale` atual. Como os mapas reversos só reconhecem
 * palavras em es-419 (são indexados pelo lado espanhol do dicionário), rodar
 * sempre é seguro: campos que já estão em pt-BR simplesmente não batem com
 * nenhuma chave e saem inalterados.
 */
export function reverseIngredientsToPt(ingredients: StructuredIngredient[]): StructuredIngredient[] {
  return ingredients.map(ing => ({
    ...ing,
    name: lookupCI(NAME_PT, NAME_PT_CI, ing.name) ?? ing.name,
    unit: lookupCI(UNIT_PT, UNIT_PT_CI, ing.unit) ?? ing.unit,
    category: ing.category ? (lookupCI(CATEGORY_PT, CATEGORY_PT_CI, ing.category) ?? ing.category) : ing.category,
    household_display: ing.household_display ? applyReverseUnitWords(ing.household_display) : ing.household_display,
  }))
}

// household_display é quase sempre "aprox. Ng"/"aprox. Nml" (sem palavras),
// mas alguns poucos casos têm "unidade(s)"/"filé(s)" dentro do texto — troca
// de volta pro pt-BR nesses casos raros pra não confundir a extração por regex.
const UNIT_PT_REVERSIBLE_KEYS = Object.keys(UNIT_PT).filter(es => es.length >= 3) // evita "g"/"ml" etc., que já são iguais nos dois idiomas
const UNIT_PT_RE = UNIT_PT_REVERSIBLE_KEYS.length > 0
  ? new RegExp(`(?<![${LETTER}])(${UNIT_PT_REVERSIBLE_KEYS.map(escapeRegExp).join('|')})(?![${LETTER}])`, 'gi')
  : null

function applyReverseUnitWords(text: string): string {
  if (!UNIT_PT_RE) return text
  return text.replace(UNIT_PT_RE, (match) => lookupCI(UNIT_PT, UNIT_PT_CI, match) ?? match)
}

/**
 * Traduz o resultado (ainda 100% em pt-BR, produzido pelo motor original)
 * pra es-419: as chaves de categoria do `items` e o `displayText`/`name` de
 * cada item.
 */
export function localizeShoppingListToEs(list: ShoppingList, locale: string): ShoppingList {
  if (locale === 'pt-BR') return list

  const translateItem = (it: ShoppingListItem): ShoppingListItem => {
    const nameEs = lookupCI(NAME_ES, NAME_ES_CI, it.name)
    const categoryEs = it.category ? (lookupCI(CATEGORY_ES, CATEGORY_ES_CI, it.category) ?? it.category) : it.category
    const unitEs = lookupCI(UNIT_ES, UNIT_ES_CI, it.unit) ?? it.unit
    const displayText = translateDisplayText(it.displayText)
    return {
      ...it,
      name: nameEs ?? it.name,
      category: categoryEs,
      unit: unitEs,
      displayText,
      household_display: it.household_display ? applyPhraseDict(it.household_display) : it.household_display,
    }
  }

  const items: Record<string, ShoppingListItem[]> = {}
  for (const [ptCategory, arr] of Object.entries(list.items)) {
    const esCategory = CATEGORY_ES[ptCategory] ?? ptCategory
    items[esCategory] = arr.map(translateItem)
  }

  return {
    items,
    optionalItems: list.optionalItems.map(translateItem),
    summary: list.summary,
  }
}
