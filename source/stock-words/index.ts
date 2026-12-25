import type { DataTableWords } from "@sharadox/interface-web-library/data-table/type";
import type { NumberFieldWords } from "@sharadox/interface-web-library/number-field/type";
import type { QrCodeScannerWords } from "@sharadox/qr-code-web-library/qr-code-scanner/type";
import type { StockLocale, StockText } from "@sharadox/stock-web-library/stock-words/type";
import type { StockUnit, SupplierOrderLineState, SupplierOrderState } from "@sharadox/stock-web-library/stock/type";

/**
 * Every word of the stock screens, in English and European Portuguese: Title Case for labels, buttons and headings
 * (Portuguese with its small words in lowercase), sentences for the rest. Nothing here names a company.
 */
export const STOCK_WORDS = {
  common: {
    add: { en: "Add", pt: "Adicionar" },
    edit: { en: "Edit", pt: "Editar" },
    save: { en: "Save", pt: "Guardar" },
    cancel: { en: "Cancel", pt: "Cancelar" },
    delete: { en: "Delete", pt: "Eliminar" },
    remove: { en: "Remove", pt: "Remover" },
    close: { en: "Close", pt: "Fechar" },
    more: { en: "More", pt: "Mais" },
    saved: { en: "Saved.", pt: "Guardado." },
    added: { en: "Added.", pt: "Adicionado." },
    deleted: { en: "Deleted.", pt: "Eliminado." },
    failed: { en: "That didn't work. Please try again.", pt: "Não resultou. Tente novamente." },
    loading: { en: "Loading…", pt: "A carregar…" },
    saving: { en: "Saving…", pt: "A guardar…" },
    actions: { en: "Actions", pt: "Ações" },
    sortBy: { en: "Sort By", pt: "Ordenar por" },
    ascending: { en: "Ascending", pt: "Ascendente" },
    descending: { en: "Descending", pt: "Descendente" },
    decrease: { en: "Decrease", pt: "Diminuir" },
    increase: { en: "Increase", pt: "Aumentar" },
  },
  item: {
    items: { en: "Items", pt: "Artigos" },
    itemsText: {
      en: "Everything you keep in stock or buy, with its price, how much you have and where it is kept.",
      pt: "Tudo o que tem em stock ou compra, com o seu preço, a quantidade que tem e onde está guardado.",
    },
    add: { en: "Add Item", pt: "Adicionar Artigo" },
    edit: { en: "Edit Item", pt: "Editar Artigo" },
    name: { en: "Name", pt: "Nome" },
    sku: { en: "SKU", pt: "Referência" },
    unit: { en: "Unit", pt: "Unidade" },
    minimum: { en: "Minimum", pt: "Mínimo" },
    minimumHint: {
      en: "Under this, it shows as one to order again.",
      pt: "Abaixo disto, aparece como a encomendar de novo.",
    },
    onHand: { en: "On Hand", pt: "Em Stock" },
    reserved: { en: "Reserved", pt: "Reservado" },
    free: { en: "Free", pt: "Livre" },
    where: { en: "Where", pt: "Onde" },
    nowhere: { en: "None in Stock", pt: "Sem Stock" },
    belowMinimum: { en: "Below Minimum", pt: "Abaixo do Mínimo" },
    noSupplier: { en: "No Supplier", pt: "Sem Fornecedor" },
    unitCost: { en: "Unit Cost", pt: "Custo Unitário" },
    unitCostMissing: {
      en: "Enter the unit cost to save this supplier's price.",
      pt: "Indique o custo unitário para guardar o preço deste fornecedor.",
    },
    unitCostHint: {
      en: "What one unit costs from this supplier, before tax.",
      pt: "Quanto custa uma unidade a este fornecedor, sem IVA.",
    },
    noItems: { en: "No Items Yet", pt: "Ainda sem Artigos" },
    noItemsText: {
      en: "Fabrics, foams and everything else kept in stock show here once added.",
      pt: "Os tecidos, espumas e tudo o que fica em stock aparecem aqui depois de adicionados.",
    },
  },
  unit: {
    meter: { en: "Meter", pt: "Metro" },
    "square-meter": { en: "Square Meter", pt: "Metro Quadrado" },
    piece: { en: "Piece", pt: "Peça" },
    kilogram: { en: "Kilogram", pt: "Quilograma" },
  },
  warehouse: {
    warehouses: { en: "Warehouses and Locations", pt: "Armazéns e Localizações" },
    warehousesText: {
      en: "The places where stock is kept, and the shelves or spots inside each one, so anyone can find an item.",
      pt: "Os sítios onde o stock é guardado, e as prateleiras ou lugares dentro de cada um, para que qualquer pessoa encontre um artigo.",
    },
    add: { en: "Add Warehouse", pt: "Adicionar Armazém" },
    identifier: { en: "Identifier", pt: "Identificador" },
    identifierHint: { en: "Lowercase words joined by hyphens.", pt: "Palavras em minúsculas unidas por hífenes." },
    locations: { en: "Locations", pt: "Localizações" },
    addLocation: { en: "Add Location", pt: "Adicionar Localização" },
    code: { en: "Code", pt: "Código" },
    codeHint: { en: "Capitals and digits, like A-03.", pt: "Maiúsculas e algarismos, como A-03." },
    printLabels: { en: "Print Labels", pt: "Imprimir Etiquetas" },
    noWarehouses: { en: "No Warehouses Yet", pt: "Ainda sem Armazéns" },
    noWarehousesText: {
      en: "Add a warehouse, then its shelves and bays, to know where everything is.",
      pt: "Adicione um armazém e depois as suas prateleiras, para saber onde está tudo.",
    },
    noLocations: { en: "No locations yet.", pt: "Ainda sem localizações." },
    location: { en: "Location", pt: "Localização" },
    showLocations: { en: "Show Locations", pt: "Mostrar Localizações" },
    hideLocations: { en: "Hide Locations", pt: "Esconder Localizações" },
    searchLocations: { en: "Search Locations", pt: "Procurar Localizações" },
    noMatch: { en: "No location matches.", pt: "Nenhuma localização corresponde." },
    label: { en: "Label", pt: "Etiqueta" },
    actions: { en: "Actions", pt: "Ações" },
    more: { en: "More for", pt: "Mais para" },
  },
  location: {
    here: { en: "What Is Here", pt: "O Que Está Aqui" },
    empty: { en: "Nothing Here", pt: "Nada Aqui" },
    emptyText: {
      en: "Stock moved or recorded here shows up here.",
      pt: "O stock movido ou registado aqui aparece aqui.",
    },
    moveHere: { en: "Move Here", pt: "Mover para Aqui" },
    moved: { en: "Moved.", pt: "Movido." },
    from: { en: "From", pt: "De" },
    item: { en: "Item", pt: "Artigo" },
    quantity: { en: "Quantity", pt: "Quantidade" },
    nothingElsewhere: {
      en: "No stock elsewhere to move here.",
      pt: "Não há stock noutro sítio para mover para aqui.",
    },
  },
  state: {
    draft: { en: "Draft", pt: "Rascunho" },
    placed: { en: "Placed", pt: "Encomendada" },
    "partly-arrived": { en: "Partly Arrived", pt: "Chegou em Parte" },
    arrived: { en: "Arrived", pt: "Chegou" },
    canceled: { en: "Canceled", pt: "Cancelada" },
  },
  lineState: {
    pending: { en: "Waiting", pt: "À Espera" },
    "partly-arrived": { en: "Partly Arrived", pt: "Chegou em Parte" },
    arrived: { en: "Arrived", pt: "Chegou" },
  },
  order: {
    orders: { en: "Supplier Orders", pt: "Encomendas a Fornecedores" },
    ordersText: {
      en: "What you order from suppliers, from the first draft until it arrives.",
      pt: "O que encomenda aos fornecedores, desde o primeiro rascunho até chegar.",
    },
    drafts: { en: "Drafts", pt: "Rascunhos" },
    arriving: { en: "Arriving", pt: "A Chegar" },
    arrived: { en: "Arrived", pt: "Chegaram" },
    canceled: { en: "Canceled", pt: "Canceladas" },
    supplier: { en: "Supplier", pt: "Fornecedor" },
    chooseSupplier: { en: "Choose a Supplier", pt: "Escolha um Fornecedor" },
    chooseItem: { en: "Choose an Item", pt: "Escolha um Artigo" },
    newOrder: { en: "New Supplier Order", pt: "Nova Encomenda a Fornecedor" },
    newOrderName: { en: "New Order", pt: "Nova Encomenda" },
    edit: { en: "Edit Order", pt: "Editar Encomenda" },
    addLine: { en: "Add Line", pt: "Adicionar Linha" },
    saveDraft: { en: "Save as Draft", pt: "Guardar como Rascunho" },
    draftSaved: { en: "Draft order saved.", pt: "Rascunho de encomenda guardado." },
    reference: { en: "Supplier's Reference", pt: "Referência do Fornecedor" },
    expected: { en: "Expected", pt: "Prevista" },
    total: { en: "Total", pt: "Total" },
    place: { en: "Place Order", pt: "Fazer Encomenda" },
    placed: { en: "Order placed.", pt: "Encomenda feita." },
    cancel: { en: "Cancel Order", pt: "Cancelar Encomenda" },
    canceledDone: { en: "Order canceled.", pt: "Encomenda cancelada." },
    keep: { en: "Keep Order", pt: "Manter Encomenda" },
    cancelText: {
      en: "Nothing of it has arrived. Cancel it?",
      pt: "Ainda não chegou nada. Cancelar a encomenda?",
    },
    recordArrival: { en: "Record Arrival", pt: "Registar Chegada" },
    arrivalRecorded: { en: "Arrival recorded.", pt: "Chegada registada." },
    line: { en: "Line", pt: "Linha" },
    arrivedOf: { en: "Arrived", pt: "Chegou" },
    noOrders: { en: "No Supplier Orders", pt: "Sem Encomendas a Fornecedores" },
    noOrdersText: {
      en: "Orders to suppliers show here once made.",
      pt: "As encomendas a fornecedores aparecem aqui depois de feitas.",
    },
  },
  arrival: {
    title: { en: "Record an Arrival", pt: "Registar uma Chegada" },
    location: { en: "Put In", pt: "Guardado em" },
    scan: { en: "Scan the Location", pt: "Ler a Localização" },
    scanned: { en: "Location found.", pt: "Localização encontrada." },
    unknownLabel: { en: "That label isn't one of this stock's.", pt: "Essa etiqueta não é deste stock." },
    line: { en: "What Arrived", pt: "O Que Chegou" },
    waiting: { en: "waiting", pt: "em falta" },
    record: { en: "Record", pt: "Registar" },
    nothingWaiting: { en: "Nothing waits to arrive.", pt: "Não há nada à espera de chegar." },
  },
  scanner: {
    start: { en: "Start Camera", pt: "Ligar Câmara" },
    stop: { en: "Stop Camera", pt: "Desligar Câmara" },
    camera: { en: "Camera", pt: "Câmara" },
    aim: { en: "Point the camera at the location's label.", pt: "Aponte a câmara para a etiqueta da localização." },
    refused: {
      en: "The camera isn't allowed: allow it in the browser's settings, or type the code.",
      pt: "A câmara não está autorizada: autorize-a nas definições do navegador, ou escreva o código.",
    },
    unavailable: { en: "There's no camera here: type the code.", pt: "Não há câmara aqui: escreva o código." },
    type: { en: "Type the Code", pt: "Escrever o Código" },
    code: { en: "Code", pt: "Código" },
    open: { en: "Open", pt: "Abrir" },
  },
  label: {
    sheet: { en: "Labels", pt: "Etiquetas" },
    print: { en: "Print", pt: "Imprimir" },
  },
  refusal: {
    "warehouse-missing": { en: "That warehouse no longer exists.", pt: "Esse armazém já não existe." },
    "storage-location-missing": { en: "That location no longer exists.", pt: "Essa localização já não existe." },
    "stock-item-missing": { en: "That item no longer exists.", pt: "Esse artigo já não existe." },
    "supplier-order-missing": { en: "That order no longer exists.", pt: "Essa encomenda já não existe." },
    "supplier-order-line-missing": {
      en: "That line is no longer in the order.",
      pt: "Essa linha já não está na encomenda.",
    },
    "stock-reservation-missing": { en: "That reservation no longer exists.", pt: "Essa reserva já não existe." },
    "identifier-invalid": {
      en: "Use lowercase letters and digits, words joined by hyphens.",
      pt: "Use letras minúsculas e algarismos, palavras unidas por hífenes.",
    },
    "code-invalid": {
      en: "Use capitals and digits joined by hyphens, like A-03.",
      pt: "Use maiúsculas e algarismos unidos por hífenes, como A-03.",
    },
    "name-invalid": { en: "Give it a name of up to 200 characters.", pt: "Dê-lhe um nome até 200 caracteres." },
    "sku-invalid": { en: "Give it a SKU of up to 64 characters.", pt: "Dê-lhe uma referência até 64 caracteres." },
    "reference-invalid": { en: "A reference has up to 100 characters.", pt: "Uma referência tem até 100 caracteres." },
    "quantity-invalid": {
      en: "Give a quantity above zero, with up to three decimals.",
      pt: "Indique uma quantidade acima de zero, até três casas decimais.",
    },
    "amount-invalid": { en: "Give an amount of zero or more.", pt: "Indique um valor de zero ou mais." },
    "date-invalid": { en: "That isn't a day.", pt: "Isso não é um dia." },
    "reason-invalid": { en: "Say why, in up to 2,000 characters.", pt: "Indique o motivo, até 2000 caracteres." },
    "number-invalid": {
      en: "Use capitals and digits joined by hyphens.",
      pt: "Use maiúsculas e algarismos unidos por hífenes.",
    },
    "lines-invalid": {
      en: "Give from 1 to 200 lines, each supplier once.",
      pt: "Indique de 1 a 200 linhas, cada fornecedor uma vez.",
    },
    "unit-invalid": { en: "Choose a unit.", pt: "Escolha uma unidade." },
    "identifier-taken": { en: "Another warehouse has that identifier.", pt: "Outro armazém tem esse identificador." },
    "code-taken": {
      en: "Another location of this warehouse has that code.",
      pt: "Outra localização deste armazém tem esse código.",
    },
    "sku-taken": { en: "Another item has that SKU.", pt: "Outro artigo tem essa referência." },
    "number-taken": { en: "Another order has that number.", pt: "Outra encomenda tem esse número." },
    "warehouse-in-use": {
      en: "Stock history names one of its locations, so it stays.",
      pt: "O histórico do stock refere uma das suas localizações, por isso fica.",
    },
    "storage-location-in-use": {
      en: "Stock history names this location, so it stays.",
      pt: "O histórico do stock refere esta localização, por isso fica.",
    },
    "stock-item-in-use": {
      en: "Orders, movements or reservations name this item, so that can't change.",
      pt: "Encomendas, movimentos ou reservas referem este artigo, por isso não pode mudar.",
    },
    "supplier-order-not-draft": {
      en: "The order is placed: its lines no longer change.",
      pt: "A encomenda está feita: as linhas já não mudam.",
    },
    "supplier-order-not-placed": { en: "Place the order first.", pt: "Faça a encomenda primeiro." },
    "supplier-order-closed": {
      en: "The order is canceled or has fully arrived.",
      pt: "A encomenda está cancelada ou já chegou toda.",
    },
    "supplier-order-arrived": {
      en: "Something of it has arrived, so it can't be canceled.",
      pt: "Já chegou parte dela, por isso não pode ser cancelada.",
    },
    "arrival-too-much": {
      en: "That's more than the line still waits for.",
      pt: "Isso é mais do que a linha ainda espera.",
    },
    "stock-short": { en: "There isn't that much there.", pt: "Não há tanto aí." },
    "adjustment-none": { en: "That's what there already is.", pt: "É o que já lá está." },
    "transfer-same-location": { en: "It is already there.", pt: "Já está aí." },
    "stock-reservation-released": { en: "That reservation has ended.", pt: "Essa reserva já terminou." },
  },
} satisfies Record<string, Record<string, StockText>>;

/**
 * A text in the reader's language.
 *
 * @example
 * say(STOCK_WORDS.location.moveHere, "pt"); // "Mover para Aqui"
 */
export function say(text: StockText, locale: StockLocale): string {
  return text[locale];
}

/**
 * The words of a refusal's reason (a stock function's, or the application's own, which falls back to a generic
 * sentence).
 *
 * @example
 * explainStockRefusal({ reason: "stock-short" }, "en"); // "There isn't that much there."
 */
export function explainStockRefusal({ reason }: { reason: string }, locale: StockLocale): string {
  const known = (STOCK_WORDS.refusal as Record<string, StockText>)[reason];
  return (known ?? STOCK_WORDS.common.failed)[locale];
}

/** Each locale's number format. */
const NUMBER_LOCALE: Record<StockLocale, string> = { en: "en-GB", pt: "pt-PT" };

/**
 * A locale's tag for numbers and money (`en-GB`, `pt-PT`).
 *
 * @example
 * numberLocale("pt"); // "pt-PT"
 */
export function numberLocale(locale: StockLocale): string {
  return NUMBER_LOCALE[locale];
}

/**
 * A quantity with its unit, the way the reader writes numbers: "12.5 m", "2 m²", "1,5 kg", "3 pieces", "1 peça".
 *
 * @example
 * formatQuantity(12.5, "meter", "pt"); // "12,5 m"
 */
export function formatQuantity(quantity: number, unit: StockUnit, locale: StockLocale): string {
  const number = new Intl.NumberFormat(NUMBER_LOCALE[locale], { maximumFractionDigits: 3 }).format(quantity);
  if (unit === "meter") return `${number} m`;
  if (unit === "square-meter") return `${number} m²`;
  if (unit === "kilogram") return `${number} kg`;
  const one = Math.abs(quantity) === 1;
  const word = locale === "pt" ? (one ? "peça" : "peças") : one ? "piece" : "pieces";
  return `${number} ${word}`;
}

/**
 * A unit's suffix in a number field ("m", "m²", "kg"; nothing for pieces).
 *
 * @example
 * unitSuffix("square-meter"); // "m²"
 */
export function unitSuffix(unit: StockUnit): string | undefined {
  return { meter: "m", "square-meter": "m²", kilogram: "kg", piece: undefined }[unit];
}

/**
 * A supplier order's state's words.
 *
 * @example
 * orderStateWords("partly-arrived", "en"); // "Partly Arrived"
 */
export function orderStateWords(state: SupplierOrderState, locale: StockLocale): string {
  return STOCK_WORDS.state[state][locale];
}

/**
 * A supplier order line's state's words.
 *
 * @example
 * lineStateWords("pending", "pt"); // "À Espera"
 */
export function lineStateWords(state: SupplierOrderLineState, locale: StockLocale): string {
  return STOCK_WORDS.lineState[state][locale];
}

/**
 * The interface table's words.
 *
 * @example
 * <DataTable words={tableWords("pt")} … />
 */
export function tableWords(locale: StockLocale): DataTableWords {
  const { common } = STOCK_WORDS;
  return {
    actions: common.actions[locale],
    loading: common.loading[locale],
    sortBy: common.sortBy[locale],
    ascending: common.ascending[locale],
    descending: common.descending[locale],
  };
}

/**
 * The interface number field's words.
 *
 * @example
 * <NumberField words={numberWords("en")} … />
 */
export function numberWords(locale: StockLocale): NumberFieldWords {
  return { decrease: STOCK_WORDS.common.decrease[locale], increase: STOCK_WORDS.common.increase[locale] };
}

/**
 * The QR code scanner's words, for reading a location's label.
 *
 * @example
 * <QrCodeScanner words={scannerWords("pt")} onRead={open} />
 */
export function scannerWords(locale: StockLocale): QrCodeScannerWords {
  const words = STOCK_WORDS.scanner;
  return {
    start: words.start[locale],
    stop: words.stop[locale],
    camera: words.camera[locale],
    aim: words.aim[locale],
    refused: words.refused[locale],
    unavailable: words.unavailable[locale],
    type: words.type[locale],
    code: words.code[locale],
    open: words.open[locale],
  };
}
