import type { B2bCatalogItem } from '../types/domain';
import { deriveB2bStockStatus, buildB2bCatalogItemId } from './b2bCatalogPricingEngine';
import { round2 } from './gstEngine';
import { getIstDateTimeIso } from './istDate';

export interface B2bDemoDistributorProfile {
  tenantId: string;
  businessName: string;
  gstin: string;
  stateCode: string;
  city: string;
  phone: string;
  ownerName: string;
  priceMultiplier: number; // Creates genuine price differentiation across distributors
  warehouses: Array<{ warehouseId: string; warehouseName: string }>;
}

export interface B2bDemoRetailerProfile {
  tenantId: string;
  businessName: string;
  gstin: string;
  stateCode: string;
  city: string;
  phone: string;
  ownerName: string;
  deliveryTerritory: string;
  creditLimitINR: number;
  paymentTermsDays: number;
}

export interface B2bDemoProductTemplate {
  skuCode: string;
  barcode: string;
  name: string;
  brand: string;
  category: string;
  hsnCode: string;
  gstRate: number;
  uom: string;
  mrp: number;
  baseTradePrice: number;
  baseCostPrice: number;
  moq: number;
  packSize: number;
  orderMultiple: number;
  isNewLaunch: boolean;
}

export const DEMO_B2B_DISTRIBUTORS: readonly B2bDemoDistributorProfile[] = [
  {
    tenantId: 'demo-b2b-dist-1',
    businessName: 'Deccan Sunrise FMCG Distributors (DEMO)',
    gstin: '29AABCD1101E1Z5',
    stateCode: '29',
    city: 'Bengaluru',
    phone: '9845010101',
    ownerName: 'Rajeshwari Nair',
    priceMultiplier: 1.0,
    warehouses: [
      { warehouseId: 'wh-d1-central', warehouseName: 'Bengaluru Peenya Central Hub' },
      { warehouseId: 'wh-d1-south', warehouseName: 'Bengaluru Electronic City Depot' }
    ]
  },
  {
    tenantId: 'demo-b2b-dist-2',
    businessName: 'Sahyadri Wholesale Trade Corp (DEMO)',
    gstin: '27AABCS2202F1Z8',
    stateCode: '27',
    city: 'Pune',
    phone: '9822020202',
    ownerName: 'Sandeep Deshmukh',
    priceMultiplier: 0.985,
    warehouses: [
      { warehouseId: 'wh-d2-chakan', warehouseName: 'Pune Chakan Logistics Hub' },
      { warehouseId: 'wh-d2-hadapsar', warehouseName: 'Pune Hadapsar Branch' }
    ]
  },
  {
    tenantId: 'demo-b2b-dist-3',
    businessName: 'Awadh Ganga Supply House (DEMO)',
    gstin: '09AABCA3303G1Z2',
    stateCode: '09',
    city: 'Lucknow',
    phone: '9415030303',
    ownerName: 'Alok Tripathi',
    priceMultiplier: 1.01,
    warehouses: [
      { warehouseId: 'wh-d3-gomti', warehouseName: 'Lucknow Gomti Nagar Depot' },
      { warehouseId: 'wh-d3-alambagh', warehouseName: 'Lucknow Alambagh Godown' }
    ]
  }
];

export const DEMO_B2B_RETAILERS: readonly B2bDemoRetailerProfile[] = [
  {
    tenantId: 'demo-b2b-ret-1',
    businessName: 'Annapurna Kirana Mart (DEMO)',
    gstin: '29AABCR4101H1Z1',
    stateCode: '29',
    city: 'Bengaluru',
    phone: '9845040401',
    ownerName: 'Ramesh Sharma',
    deliveryTerritory: 'South Bengaluru Route',
    creditLimitINR: 150000,
    paymentTermsDays: 14
  },
  {
    tenantId: 'demo-b2b-ret-2',
    businessName: 'Balaji Family Super Bazaar (DEMO)',
    gstin: '29AABCR4102H1Z3',
    stateCode: '29',
    city: 'Bengaluru',
    phone: '9845040402',
    ownerName: 'Mahesh Gupta',
    deliveryTerritory: 'South Bengaluru Route',
    creditLimitINR: 200000,
    paymentTermsDays: 21
  },
  {
    tenantId: 'demo-b2b-ret-3',
    businessName: 'Lakshmi General & Medical Store (DEMO)',
    gstin: '27AABCR4103H1Z5',
    stateCode: '27',
    city: 'Pune',
    phone: '9822040403',
    ownerName: 'Prakash Kulkarni',
    deliveryTerritory: 'Pune East Route',
    creditLimitINR: 120000,
    paymentTermsDays: 14
  },
  {
    tenantId: 'demo-b2b-ret-4',
    businessName: 'Sai Krupa Provisions & Dairy (DEMO)',
    gstin: '27AABCR4104H1Z7',
    stateCode: '27',
    city: 'Pune',
    phone: '9822040404',
    ownerName: 'Sunita Patil',
    deliveryTerritory: 'Pune East Route',
    creditLimitINR: 100000,
    paymentTermsDays: 10
  },
  {
    tenantId: 'demo-b2b-ret-5',
    businessName: 'New Metro Kirana Emporium (DEMO)',
    gstin: '09AABCR4105H1Z9',
    stateCode: '09',
    city: 'Lucknow',
    phone: '9415040405',
    ownerName: 'Vineet Srivastava',
    deliveryTerritory: 'Central Lucknow Route',
    creditLimitINR: 175000,
    paymentTermsDays: 15
  }
];

interface CategoryCatalogSeed {
  category: string;
  prefix: string;
  hsnCode: string;
  gstRate: number;
  uom: string;
  moq: number;
  packSize: number;
  orderMultiple: number;
  items: Array<[string, string, number, number]>; // [name, brand, mrp, baseTradePrice]
}

// 9 authentic Indian retail categories × 12 items = 108 realistic Indian retail SKUs across 0%, 5%, 12%, 18% & 28% GST!
const CATEGORY_SEEDS: readonly CategoryCatalogSeed[] = [
  {
    category: 'Staples & Grains',
    prefix: 'STP',
    hsnCode: '1101',
    gstRate: 5,
    uom: 'PCS',
    moq: 5,
    packSize: 5,
    orderMultiple: 5,
    items: [
      ['Chakki Fresh Atta 5kg', 'Aashirvaad', 265, 228],
      ['Chakki Fresh Atta 10kg', 'Aashirvaad', 510, 442],
      ['Select Sharbati Atta 5kg', 'Aashirvaad', 325, 280],
      ['Multigrain Atta 5kg', 'Pillsbury', 340, 290],
      ['Toor Dal Unpolished 1kg', 'Tata Sampann', 195, 165],
      ['Moong Dal Yellow 1kg', 'Tata Sampann', 175, 148],
      ['Chana Dal 1kg', 'Tata Sampann', 120, 102],
      ['Basmati Rice Classic 5kg', 'India Gate', 690, 585],
      ['Basmati Rice Rozana 5kg', 'Daawat', 495, 422],
      ['Sona Masoori Rice 5kg', 'Fortune', 360, 308],
      ['Poha Thick 500g', 'Rajdhani', 58, 48],
      ['Besan Fine 1kg', 'Rajdhani', 135, 114]
    ]
  },
  {
    category: 'Fresh & Zero-GST Essentials',
    prefix: 'ZGS',
    hsnCode: '0713',
    gstRate: 0,
    uom: 'KG',
    moq: 10,
    packSize: 10,
    orderMultiple: 5,
    items: [
      ['Loose Whole Wheat Lokwan 1kg', 'Mandi Fresh', 42, 35],
      ['Loose Raw Peanuts Bold 1kg', 'Mandi Fresh', 155, 132],
      ['Loose Kabuli Chana 1kg', 'Mandi Fresh', 165, 140],
      ['Loose Rajma Chitra 1kg', 'Mandi Fresh', 170, 145],
      ['Loose Jaggery Kolhapur 1kg', 'Gramin Gold', 85, 70],
      ['Iodised Salt Crystal 1kg', 'Tata Salt', 28, 23],
      ['Rock Salt Sendha 500g', 'Catch', 45, 36],
      ['Loose Ragi Whole 1kg', 'Sahyadri Agro', 56, 46],
      ['Loose Jowar White 1kg', 'Sahyadri Agro', 64, 52],
      ['Loose Bajra Clean 1kg', 'Sahyadri Agro', 52, 42],
      ['Fresh Paneer Bulk Pack 1kg', 'Nandini', 380, 330],
      ['Curd Pouch Trade 500g', 'Amul', 38, 32]
    ]
  },
  {
    category: 'Edible Oils & Ghee',
    prefix: 'OIL',
    hsnCode: '1512',
    gstRate: 5,
    uom: 'LTR',
    moq: 10,
    packSize: 10,
    orderMultiple: 5,
    items: [
      ['Refined Sunflower Oil 1L', 'Fortune', 155, 132],
      ['Refined Sunflower Oil 5L Jar', 'Fortune', 760, 655],
      ['Gold Filtered Groundnut Oil 1L', 'Dhara', 225, 194],
      ['Kachi Ghani Mustard Oil 1L', 'Fortune', 185, 158],
      ['Active Rice Bran Oil 1L', 'Saffola', 199, 169],
      ['Gold Blended Oil 1L', 'Saffola', 215, 184],
      ['Refined Soyabean Oil 1L', 'Gemini', 148, 126],
      ['Pure Cow Ghee 500ml', 'Amul', 345, 298],
      ['Pure Cow Ghee 1L', 'Amul', 675, 585],
      ['Desi Cow Ghee 500ml', 'Gowardhan', 360, 310],
      ['Filtered Gingelly Oil 500ml', 'Idhayam', 235, 202],
      ['Cold Pressed Coconut Oil 500ml', 'Parachute', 180, 152]
    ]
  },
  {
    category: 'Dairy & Beverages',
    prefix: 'BEV',
    hsnCode: '0902',
    gstRate: 5,
    uom: 'PCS',
    moq: 6,
    packSize: 6,
    orderMultiple: 6,
    items: [
      ['Red Label Leaf Tea 250g', 'Brooke Bond', 155, 128],
      ['Red Label Natural Care 500g', 'Brooke Bond', 325, 274],
      ['Taj Mahal Tea 250g', 'Brooke Bond', 195, 165],
      ['Gold Assam Tea 500g', 'Tata Tea', 310, 260],
      ['Chakra Gold Dust Tea 250g', 'Tata Tea', 148, 124],
      ['Instant Coffee Pouch 50g', 'Bru', 120, 100],
      ['Classic Instant Coffee 90g Jar', 'Nescafe', 340, 286],
      ['Sunrise Instant Coffee 100g', 'Nescafe', 210, 176],
      ['Toned UHT Milk 1L Tetra', 'Amul Taaza', 74, 64],
      ['Salted Butter 100g', 'Amul', 60, 52],
      ['Salted Butter 500g', 'Amul', 285, 248],
      ['Cheese Slices 200g Pack', 'Britannia', 145, 122]
    ]
  },
  {
    category: 'Packaged Foods & Noodles',
    prefix: 'PKF',
    hsnCode: '1902',
    gstRate: 12,
    uom: 'PCS',
    moq: 12,
    packSize: 12,
    orderMultiple: 6,
    items: [
      ['2-Minute Masala Noodles 280g', 'Maggi', 60, 49],
      ['Masala Noodles Family 560g', 'Maggi', 115, 95],
      ['Magic Masala Noodles 270g', 'YiPPee', 58, 47],
      ['Rich Tomato Ketchup 900g', 'Kissan', 145, 118],
      ['Mixed Fruit Jam 500g', 'Kissan', 185, 152],
      ['Instant Oats 1kg Pouch', 'Quaker', 199, 164],
      ['Masala Oats Classic 500g', 'Saffola', 215, 176],
      ['Corn Flakes Original 475g', 'Kelloggs', 210, 174],
      ['Roasted Vermicelli 400g', 'Bambino', 62, 50],
      ['Idli Rava Mix 500g', 'MTR', 110, 90],
      ['Gulab Jamun Mix 200g', 'MTR', 125, 102],
      ['Peanut Butter Creamy 510g', 'Pintola', 225, 185]
    ]
  },
  {
    category: 'Biscuits & Snacks',
    prefix: 'SNK',
    hsnCode: '1905',
    gstRate: 18,
    uom: 'PCS',
    moq: 12,
    packSize: 12,
    orderMultiple: 6,
    items: [
      ['Parle-G Gold Biscuits 250g', 'Parle', 35, 28],
      ['Marie Gold Biscuits 250g', 'Britannia', 40, 32],
      ['Good Day Cashew 200g', 'Britannia', 50, 40],
      ['Dark Fantasy Choco Fills 150g', 'Sunfeast', 80, 65],
      ['Hide & Seek Fab 100g', 'Parle', 35, 28],
      ['Classic Salted Chips 90g', 'Lays', 50, 40],
      ['Masala Munch 85g', 'Kurkure', 20, 16],
      ['Aloo Bhujia 400g', 'Haldirams', 110, 88],
      ['Khatta Meetha Namkeen 400g', 'Haldirams', 98, 79],
      ['Monaco Salted Crackers 200g', 'Parle', 40, 32],
      ['Bourbon Cream Biscuits 150g', 'Britannia', 40, 32],
      ['Makhana Roasted Peri Peri 70g', 'Farmley', 135, 108]
    ]
  },
  {
    category: 'Spices & Masalas',
    prefix: 'SPC',
    hsnCode: '0910',
    gstRate: 5,
    uom: 'PCS',
    moq: 10,
    packSize: 10,
    orderMultiple: 5,
    items: [
      ['Turmeric Powder 200g', 'Everest', 82, 67],
      ['Kashmiri Lal Mirch 100g', 'Everest', 95, 78],
      ['Garam Masala 100g', 'Everest', 98, 80],
      ['Pav Bhaji Masala 100g', 'Everest', 88, 72],
      ['Coriander Powder 200g', 'MDH', 76, 62],
      ['Chana Masala 100g', 'MDH', 86, 70],
      ['Kitchen King Masala 100g', 'MDH', 92, 75],
      ['Sambar Powder 200g', 'MTR', 120, 98],
      ['Rasam Powder 100g', 'MTR', 72, 59],
      ['Cumin Whole Jeera 200g', 'Catch', 145, 120],
      ['Black Pepper Whole 100g', 'Catch', 130, 106],
      ['Hing Compounded 50g', 'LG', 115, 94]
    ]
  },
  {
    category: 'Personal & Home Care',
    prefix: 'PHC',
    hsnCode: '3401',
    gstRate: 18,
    uom: 'PCS',
    moq: 12,
    packSize: 12,
    orderMultiple: 6,
    items: [
      ['Bath Soap Rose 100g', 'Lux', 42, 32],
      ['Original Germ Soap 125g', 'Dettol', 62, 49],
      ['Cream Beauty Bar 100g', 'Dove', 68, 54],
      ['Strong Teeth Toothpaste 200g', 'Colgate', 135, 108],
      ['Red Ayurvedic Paste 200g', 'Dabur', 125, 99],
      ['Anti-Dandruff Shampoo 180ml', 'Head & Shoulders', 195, 156],
      ['Hair Fall Rescue Shampoo 180ml', 'Dove', 205, 164],
      ['Easy Wash Detergent 1kg', 'Surf Excel', 145, 118],
      ['Matic Top Load Liquid 1L', 'Surf Excel', 240, 196],
      ['Dishwash Gel Lemon 500ml', 'Vim', 125, 100],
      ['Power Plus Toilet Cleaner 500ml', 'Harpic', 112, 90],
      ['Disinfectant Floor Cleaner 1L', 'Lizol', 225, 182]
    ]
  },
  {
    category: 'Aerated Drinks & Premium Treats',
    prefix: 'PRM',
    hsnCode: '2202',
    gstRate: 28,
    uom: 'PCS',
    moq: 12,
    packSize: 12,
    orderMultiple: 6,
    items: [
      ['Cola Soft Drink 750ml PET', 'Thums Up', 45, 34],
      ['Lemon-Lime Drink 750ml PET', 'Sprite', 45, 34],
      ['Mango Drink 600ml PET', 'Maaza', 42, 32],
      ['Orange Fizzy Drink 750ml', 'Fanta', 45, 34],
      ['Club Soda 750ml PET', 'Kinley', 22, 16],
      ['Energy Drink Can 250ml', 'Red Bull', 125, 96],
      ['Cold Coffee Can 180ml', 'Nescafe', 60, 46],
      ['Dairy Milk Silk 150g', 'Cadbury', 195, 152],
      ['KitKat 4-Finger Pack', 'Nestle', 40, 31],
      ['Bournville Dark 80g', 'Cadbury', 115, 90],
      ['Ferrero Moments 16pc', 'Ferrero', 299, 232],
      ['Sparkling Ginger Ale 300ml', 'Schweppes', 65, 50]
    ]
  }
];

export function buildDemo108ProductTemplates(): B2bDemoProductTemplate[] {
  const out: B2bDemoProductTemplate[] = [];
  let seq = 1;
  for (const cat of CATEGORY_SEEDS) {
    for (let idx = 0; idx < cat.items.length; idx++) {
      const [name, brand, mrp, baseTradePrice] = cat.items[idx];
      const skuCode = `${cat.prefix}-${String(idx + 1).padStart(3, '0')}`;
      const barcode = `89079${String(seq).padStart(8, '0')}`;
      const baseCostPrice = round2(baseTradePrice * 0.88);
      out.push({
        skuCode,
        barcode,
        name,
        brand,
        category: cat.category,
        hsnCode: cat.hsnCode,
        gstRate: cat.gstRate,
        uom: cat.uom,
        mrp,
        baseTradePrice,
        baseCostPrice,
        moq: cat.moq,
        packSize: cat.packSize,
        orderMultiple: cat.orderMultiple,
        isNewLaunch: idx === 0 // First item in each of the 9 categories is a New Launch
      });
      seq += 1;
    }
  }
  return out;
}

/** Publishes all 108 realistic Indian products across each of the 3 distributors with differentiated prices & stock! */
export function buildDemoCatalogItemsForAllDistributors(): B2bCatalogItem[] {
  const templates = buildDemo108ProductTemplates();
  const nowIst = getIstDateTimeIso();
  const items: B2bCatalogItem[] = [];

  for (let dIdx = 0; dIdx < DEMO_B2B_DISTRIBUTORS.length; dIdx++) {
    const dist = DEMO_B2B_DISTRIBUTORS[dIdx];
    for (let pIdx = 0; pIdx < templates.length; pIdx++) {
      const tpl = templates[pIdx];
      // Deterministic per-distributor rate variation so retailers see genuine Best Price winners across all 3 distributors!
      const skew = ((pIdx + dIdx) % 3 === 0 ? 0.975 : (pIdx + dIdx) % 3 === 1 ? 1.0 : 1.02) * dist.priceMultiplier;
      const tradeRate = round2(Math.min(tpl.mrp * 0.96, tpl.baseTradePrice * skew));
      const costRate = round2(tradeRate * 0.87);
      const availQty = (pIdx + dIdx) % 19 === 0 ? 0 : 80 + ((pIdx * 17 + dIdx * 31) % 240);

      items.push({
        id: buildB2bCatalogItemId(dist.tenantId, tpl.skuCode),
        distributorTenantId: dist.tenantId,
        distributorBusinessName: dist.businessName,
        skuId: tpl.skuCode.toLowerCase(),
        skuCode: tpl.skuCode,
        barcode: tpl.barcode,
        name: tpl.name,
        brand: tpl.brand,
        category: tpl.category,
        description: `${tpl.brand} ${tpl.name} — HSN ${tpl.hsnCode} (${tpl.gstRate}% GST)`,
        hsnCode: tpl.hsnCode,
        gstRate: tpl.gstRate,
        uom: tpl.uom,
        mrp: tpl.mrp,
        baseSellingPrice: tradeRate,
        priceIncludesGst: false,
        distributorCostPrice: costRate,
        moq: tpl.moq,
        packSize: tpl.packSize,
        orderMultiple: tpl.orderMultiple,
        stockStatus: deriveB2bStockStatus(availQty, tpl.moq),
        availableQty: availQty,
        expectedReplenishmentIso: availQty === 0 ? '2026-12-28' : undefined,
        isNewLaunch: tpl.isNewLaunch,
        isDiscontinued: false,
        published: true,
        updatedAtIst: nowIst,
        updatedBy: dist.ownerName,
        dataMode: 'DEMO_SANDBOX'
      });
    }
  }
  return items;
}
