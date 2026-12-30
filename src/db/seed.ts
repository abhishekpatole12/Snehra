import { eq, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  branches,
  categories,
  legalPages,
  offers,
  pricingRules,
  products,
  securitySettings,
  siteContent,
} from './schema.ts';

const IMG_HERO = '/src/assets/images/snehra_hero_gold_1798650516466.jpg';
const IMG_BRIDAL = '/src/assets/images/snehra_showcase_bridal_1798650516180.jpg';
const IMG_BANGLES = '/src/assets/images/snehra_bangles_collection_1798650517986.jpg';
const IMG_EARRINGS = '/src/assets/images/snehra_earrings_jhumka_1798650518131.jpg';
const IMG_RINGS = '/src/assets/images/snehra_rings_minimal_1798650518470.jpg';
const IMG_ATELIER = '/src/assets/images/snehra_atelier_craft_1798650519043.jpg';

let seedPromise: Promise<void> | null = null;

export async function ensureSeedData(): Promise<void> {
  if (seedPromise) return seedPromise;
  seedPromise = runSeed().catch((err) => {
    seedPromise = null;
    console.error('Seed check error:', err);
  });
  return seedPromise;
}

async function runSeed(): Promise<void> {
  // 1. Primary Pune Branch (only verified city/state — address/phone/email remain clearly marked for owner setup)
  const branchCount = await db.select({ count: sql<number>`count(*)::int` }).from(branches);
  let primaryBranchId = 1;
  if ((branchCount[0]?.count ?? 0) === 0) {
    const [branch] = await db
      .insert(branches)
      .values({
        name: 'SNEHRA Atelier — Pune',
        city: 'Pune',
        state: 'Maharashtra',
        address: 'Full street address to be updated by the owner',
        phone: '',
        whatsapp: '',
        email: '',
        hours: 'Appointment schedule to be confirmed',
        isPrimary: true,
        isActive: true,
      })
      .returning();
    primaryBranchId = branch.id;
  } else {
    const first = await db.select().from(branches).limit(1);
    if (first[0]) primaryBranchId = first[0].id;
  }

  // 2. Categories
  const categoryData = [
    {
      slug: 'necklaces',
      nameEn: 'Necklaces & Collars',
      nameMr: 'हार आणि नेकलेस',
      descriptionEn: 'Sculptural gold collars and heirloom bridal necklaces handcrafted for ceremonial and modern elegance.',
      descriptionMr: 'पारंपरिक आणि आधुनिक सौंदर्यासाठी हाताने घडवलेले सुवर्ण हार.',
      imageUrl: IMG_BRIDAL,
      sortOrder: 1,
    },
    {
      slug: 'bangles-kadas',
      nameEn: 'Bangles & Kadas',
      nameMr: 'बांगड्या आणि कडे',
      descriptionEn: 'Hammered cuffs, mirror-finished bands, and intricately carved golden kadas designed to stack gracefully.',
      descriptionMr: 'आकर्षक नक्षीकाम आणि मॅट-पॉलिश फिनिशमधील सुवर्ण बांगड्या व कडे.',
      imageUrl: IMG_BANGLES,
      sortOrder: 2,
    },
    {
      slug: 'earrings',
      nameEn: 'Earrings & Jhumkas',
      nameMr: 'कानातले आणि झुमके',
      descriptionEn: 'Granulated golden jhumkas and fluid drop silhouettes calibrated for effortless balance.',
      descriptionMr: 'संतुलित आणि नाजूक घडणीचे पारंपरिक झुमके व ड्रॉप इअरिंग्ज.',
      imageUrl: IMG_EARRINGS,
      sortOrder: 3,
    },
    {
      slug: 'rings',
      nameEn: 'Rings & Bands',
      nameMr: 'अंगठ्या आणि बँड्स',
      descriptionEn: 'Organic sculpted statement rings and clean architectural yellow gold bands for everyday expression.',
      descriptionMr: 'दैनंदिन आणि विशेष प्रसंगांसाठी आधुनिक घडणीच्या सुवर्ण अंगठ्या.',
      imageUrl: IMG_RINGS,
      sortOrder: 4,
    },
    {
      slug: 'bespoke-bridal',
      nameEn: 'Bespoke Bridal',
      nameMr: 'वधू अलंकार संग्रह',
      descriptionEn: 'One-of-one commissioned ensembles tailored to your saree drapery, neckline, and family heritage.',
      descriptionMr: 'तुमच्या लग्नसमारंभासाठी विशेष डिझाइन केलेले सानुकूल सुवर्ण दागिने.',
      imageUrl: IMG_HERO,
      sortOrder: 5,
    },
  ];

  const categoryMap: Record<string, number> = {};
  for (const cat of categoryData) {
    const existing = await db.select().from(categories).where(eq(categories.slug, cat.slug)).limit(1);
    if (existing[0]) {
      categoryMap[cat.slug] = existing[0].id;
    } else {
      const [inserted] = await db.insert(categories).values(cat).returning();
      categoryMap[cat.slug] = inserted.id;
    }
  }

  // 3. Curated showcase catalogue (prices intentionally null => "Price on Enquiry", zero fabricated stats/reviews)
  const productCount = await db.select({ count: sql<number>`count(*)::int` }).from(products);
  if ((productCount[0]?.count ?? 0) === 0) {
    await db.insert(products).values([
      {
        sku: 'SNR-NCK-001',
        slug: 'swarnakanta-sculpted-collar',
        nameEn: 'Swarnakanta Sculpted Collar',
        nameMr: 'स्वर्णकांता नेकलेस सेट',
        categoryId: categoryMap['necklaces'],
        subcategory: 'Collar Necklace',
        descriptionEn:
          'A ceremonial collar crafted in yellow gold with fine relief filigree and balanced articulated links. Designed to contour cleanly along the collarbone. Paired with coordinating drop earrings.',
        descriptionMr:
          'बारीक नक्षीकाम आणि संतुलित जोडणीसह घडवलेला पारंपरिक सुवर्ण नेकलेस सेट.',
        images: [IMG_HERO, IMG_BRIDAL],
        materials: 'Yellow Gold (22K — custom purity available on request)',
        dimensions: 'Available in custom lengths · Made to measure',
        purity: '22K',
        color: 'Yellow Gold',
        size: 'Customisable',
        basePriceInr: null,
        makingChargesInr: null,
        taxRatePercent: '3.00',
        stockQuantity: 1,
        lowStockThreshold: 2,
        branchAvailability: [primaryBranchId],
        isCustomizable: true,
        isFeatured: true,
        isNewArrival: true,
        status: 'PUBLISHED',
        approvalStatus: 'APPROVED',
        specifications: [
          { label: 'Finish', value: 'Antique Satin & High Polish' },
          { label: 'Closure', value: 'Adjustable Silk Cord or Gold Clasp' },
          { label: 'Origin', value: 'Crafted in Pune, India' },
          { label: 'Pricing', value: 'Quoted upon enquiry based on verified metal weight & daily rate' },
        ],
        variants: [
          { label: 'Collar Only', size: '16 in', color: 'Yellow Gold' },
          { label: 'Collar with Matching Drops', size: '16 in', color: 'Yellow Gold' },
        ],
        seoTitle: 'Swarnakanta Sculpted Collar | SNEHRA Pune',
        seoDescription: 'Handcrafted yellow gold collar necklace by SNEHRA, Pune. Available for private viewing and bespoke customisation.',
      },
      {
        sku: 'SNR-BRD-002',
        slug: 'devyani-filigree-bridal-haar',
        nameEn: 'Devyani Filigree Bridal Haar',
        nameMr: 'देवयानी वधू हार',
        categoryId: categoryMap['bespoke-bridal'],
        subcategory: 'Bridal Necklace',
        descriptionEn:
          'Hand-pierced gold filigree medallions linked in soft graduating curves, finished with delicate pearl-style fringe droplets. Ideal as a layered bridal centrepiece.',
        descriptionMr:
          'नाजूक फिलिग्री कारागिरीने घडवलेला भव्य वधू सुवर्ण हार.',
        images: [IMG_BRIDAL, IMG_HERO],
        materials: 'Yellow Gold (22K) with ornamental bead drops',
        dimensions: 'Mid-length bridal drop · Customisable',
        purity: '22K',
        color: 'Antique Gold',
        size: 'Customisable',
        basePriceInr: null,
        makingChargesInr: null,
        taxRatePercent: '3.00',
        stockQuantity: 1,
        lowStockThreshold: 2,
        branchAvailability: [primaryBranchId],
        isCustomizable: true,
        isFeatured: true,
        isNewArrival: false,
        status: 'PUBLISHED',
        approvalStatus: 'APPROVED',
        specifications: [
          { label: 'Technique', value: 'Hand-pierced filigree & granulation' },
          { label: 'Finish', value: 'Soft Antique Gold' },
          { label: 'Customisation', value: 'Length, pendant drop, and bead colour available' },
        ],
        variants: [
          { label: 'Antique Yellow Gold', color: 'Antique Gold' },
          { label: 'Bright Yellow Gold', color: 'Yellow Gold' },
        ],
        seoTitle: 'Devyani Filigree Bridal Haar | SNEHRA Pune',
        seoDescription: 'Explore the Devyani Filigree Bridal Haar by SNEHRA, Pune. Request a private consultation or bespoke sizing.',
      },
      {
        sku: 'SNR-BNG-003',
        slug: 'tarini-stackable-gold-kadas',
        nameEn: 'Tarini Stackable Gold Kadas',
        nameMr: 'तारिणी सुवर्ण कडे संच',
        categoryId: categoryMap['bangles-kadas'],
        subcategory: 'Kadas & Bangles',
        descriptionEn:
          'A refined trio contrasting three textures of gold: a softly hammered matte cuff, a mirror-domed band, and an open-work carved floral kada.',
        descriptionMr:
          'मॅट हॅमर्ड, मिरर पॉलिश आणि नक्षीदार अशा तीन वेगळ्या पोतांच्या सुवर्ण बांगड्यांचा संच.',
        images: [IMG_BANGLES, IMG_ATELIER],
        materials: 'Yellow Gold (22K)',
        dimensions: 'Sizes 2.2 to 2.8 available on order',
        purity: '22K',
        color: 'Yellow Gold',
        size: '2.4 (Custom)',
        basePriceInr: null,
        makingChargesInr: null,
        taxRatePercent: '3.00',
        stockQuantity: 3,
        lowStockThreshold: 2,
        branchAvailability: [primaryBranchId],
        isCustomizable: true,
        isFeatured: true,
        isNewArrival: true,
        status: 'PUBLISHED',
        approvalStatus: 'APPROVED',
        specifications: [
          { label: 'Surface Finishes', value: 'Hammered Matte, Mirror Polish, Carved Relief' },
          { label: 'Clasp', value: 'Slip-on or concealed screw hinge' },
          { label: 'Set Options', value: 'Single piece, pair, or trio' },
        ],
        variants: [
          { label: 'Size 2.2', size: '2.2' },
          { label: 'Size 2.4', size: '2.4' },
          { label: 'Size 2.6', size: '2.6' },
        ],
        seoTitle: 'Tarini Stackable Gold Kadas | SNEHRA Pune',
        seoDescription: 'Sculpted hammered, polished, and carved gold kadas handcrafted in Pune by SNEHRA.',
      },
      {
        sku: 'SNR-EAR-004',
        slug: 'madhura-granulated-jhumkas',
        nameEn: 'Madhura Granulated Jhumkas',
        nameMr: 'मधुरा झुमके',
        categoryId: categoryMap['earrings'],
        subcategory: 'Jhumka Drops',
        descriptionEn:
          'Classic bell-silhouette jhumkas detailed with hand-soldered gold rawa beads, floral studs, and luminous droplet edging. Engineered for balanced, comfortable wear.',
        descriptionMr:
          'बारीक रवा मणी आणि फुलांच्या डिझाइनसह घडवलेले पारंपरिक सुवर्ण झुमके.',
        images: [IMG_EARRINGS, IMG_BRIDAL],
        materials: 'Yellow Gold (22K) with accent stones',
        dimensions: 'Drop length customisable upon request',
        purity: '22K',
        color: 'Yellow Gold',
        size: 'Medium',
        basePriceInr: null,
        makingChargesInr: null,
        taxRatePercent: '3.00',
        stockQuantity: 2,
        lowStockThreshold: 2,
        branchAvailability: [primaryBranchId],
        isCustomizable: true,
        isFeatured: true,
        isNewArrival: true,
        status: 'PUBLISHED',
        approvalStatus: 'APPROVED',
        specifications: [
          { label: 'Back Type', value: 'South-Indian Screw Post or Push Back' },
          { label: 'Detail', value: 'Hand-granulated gold beadwork' },
          { label: 'Pair Weight', value: 'Verified at consultation' },
        ],
        variants: [
          { label: 'Push Back', color: 'Yellow Gold' },
          { label: 'Screw Back', color: 'Yellow Gold' },
        ],
        seoTitle: 'Madhura Granulated Jhumkas | SNEHRA Pune',
        seoDescription: 'Traditional handcrafted gold jhumka earrings with fine granulation by SNEHRA, Pune.',
      },
      {
        sku: 'SNR-RNG-005',
        slug: 'aadhya-sculpted-gold-rings',
        nameEn: 'Aadhya Sculpted Gold Rings',
        nameMr: 'आध्या सुवर्ण अंगठी संग्रह',
        categoryId: categoryMap['rings'],
        subcategory: 'Statement Rings',
        descriptionEn:
          'Contemporary organic gold rings cast with fluid undulating contours and crisp geometric planes, alongside a pared-back mirror band.',
        descriptionMr:
          'आधुनिक आणि मिनिमलिस्ट डिझाइनच्या सुवर्ण अंगठ्या व बँड्स.',
        images: [IMG_RINGS, IMG_BANGLES],
        materials: 'Yellow Gold (18K / 22K options)',
        dimensions: 'Ring sizes made to order',
        purity: '18K',
        color: 'Yellow Gold',
        size: 'Custom',
        basePriceInr: null,
        makingChargesInr: null,
        taxRatePercent: '3.00',
        stockQuantity: 4,
        lowStockThreshold: 2,
        branchAvailability: [primaryBranchId],
        isCustomizable: true,
        isFeatured: true,
        isNewArrival: true,
        status: 'PUBLISHED',
        approvalStatus: 'APPROVED',
        specifications: [
          { label: 'Profile', value: 'Comfort-fit inner shank' },
          { label: 'Purity Options', value: '18K or 22K Yellow Gold' },
          { label: 'Sizing', value: 'Individual ring sizing available' },
        ],
        variants: [
          { label: 'Ribbon Wave Ring', color: 'Yellow Gold' },
          { label: 'Faceted Band', color: 'Yellow Gold' },
          { label: 'Classic Smooth Band', color: 'Yellow Gold' },
        ],
        seoTitle: 'Aadhya Sculpted Gold Rings | SNEHRA Pune',
        seoDescription: 'Modern sculpted yellow gold statement rings and everyday bands from SNEHRA, Pune.',
      },
      {
        sku: 'SNR-BSP-006',
        slug: 'atelier-bespoke-pendant-commission',
        nameEn: 'Atelier Bespoke Pendant Commission',
        nameMr: 'विशेष सानुकूल पेंडंट रचना',
        categoryId: categoryMap['necklaces'],
        subcategory: 'Bespoke Pendant',
        descriptionEn:
          'From hand-drawn motif sketch to finished gold piece, our Pune atelier collaborates with you to translate personal stories and heirlooms into wearable gold.',
        descriptionMr:
          'हाताने काढलेल्या स्केचपासून तयार सुवर्ण पेंडंटपर्यंत वैयक्तिक रचना.',
        images: [IMG_ATELIER, IMG_HERO],
        materials: 'Yellow Gold (18K / 22K) — optional gemstone setting',
        dimensions: 'Tailored to your design brief',
        purity: '22K',
        color: 'Yellow Gold',
        size: 'Bespoke',
        basePriceInr: null,
        makingChargesInr: null,
        taxRatePercent: '3.00',
        stockQuantity: 1,
        lowStockThreshold: 1,
        branchAvailability: [primaryBranchId],
        isCustomizable: true,
        isFeatured: true,
        isNewArrival: false,
        status: 'PUBLISHED',
        approvalStatus: 'APPROVED',
        specifications: [
          { label: 'Process', value: 'Consultation → Sketch → Wax/Model Review → Handcrafted Finish' },
          { label: 'Timeline', value: 'Confirmed upon design approval' },
          { label: 'Studio', value: 'Pune, Maharashtra' },
        ],
        variants: [{ label: 'Private Commission', color: 'Yellow Gold' }],
        seoTitle: 'Atelier Bespoke Pendant Commission | SNEHRA Pune',
        seoDescription: 'Commission a custom gold pendant with the SNEHRA atelier in Pune, Maharashtra.',
      },
    ]);
  }

  // 4. Site Content (CMS editable without code)
  const contentDefaults = [
    {
      key: 'hero_eyebrow',
      valueEn: 'Pune, Maharashtra · Fine Gold Jewellery',
      valueMr: 'पुणे, महाराष्ट्र · सुवर्ण अलंकार दालन',
    },
    {
      key: 'hero_headline',
      valueEn: 'For every version of you.',
      valueMr: 'तुमच्या प्रत्येक रूपासाठी.',
    },
    {
      key: 'hero_subheadline',
      valueEn: 'Sculptural gold silhouettes crafted with quiet restraint — uniting heritage craft and contemporary form.',
      valueMr: 'पारंपरिक कारागिरी आणि आधुनिक रचनेचा सुंदर संगम असलेले सुवर्ण दागिने.',
    },
    {
      key: 'brand_story_title',
      valueEn: 'Shaped slowly, worn across generations.',
      valueMr: 'काळजीपूर्वक घडवलेले, पिढ्यानपिढ्या जपलेले.',
    },
    {
      key: 'brand_story_body',
      valueEn:
        'At SNEHRA in Pune, every design begins on paper — balancing light, proportion, and comfort so gold feels as natural on an ordinary morning as it does on your most treasured evening.',
      valueMr:
        'पुण्यातील स्नेहरा दालनात प्रत्येक डिझाइनची सुरुवात कागदावरील रेखाटनातून होते. प्रकाश, प्रमाण आणि आराम यांचा समतोल राखून प्रत्येक दागिना घडवला जातो.',
    },
    {
      key: 'contact_phone',
      valueEn: 'To be updated',
      valueMr: 'अद्ययावत करणे बाकी',
    },
    {
      key: 'contact_whatsapp',
      valueEn: '',
      valueMr: '',
    },
    {
      key: 'contact_email',
      valueEn: 'To be updated',
      valueMr: 'अद्ययावत करणे बाकी',
    },
    {
      key: 'contact_address',
      valueEn: 'Pune, Maharashtra, India (Exact showroom address to be updated)',
      valueMr: 'पुणे, महाराष्ट्र, भारत (दालनाचा संपूर्ण पत्ता लवकरच अद्ययावत केला जाईल)',
    },
    {
      key: 'business_hours',
      valueEn: 'To be announced — private appointments accepted on request',
      valueMr: 'लवकरच जाहीर केले जाईल — विनंतीनुसार खाजगी भेट उपलब्ध',
    },
    {
      key: 'instagram_url',
      valueEn: 'https://www.instagram.com/snehra__foreveryversionofyou',
      valueMr: 'https://www.instagram.com/snehra__foreveryversionofyou',
    },
  ];

  for (const item of contentDefaults) {
    await db.insert(siteContent).values(item).onConflictDoNothing({ target: siteContent.key });
  }

  // 5. Legal Policy Drafts (clearly flagged for lawyer / CA review under Indian law)
  const legalDefaults = [
    {
      slug: 'privacy-policy',
      titleEn: 'Privacy Policy',
      titleMr: 'गोपनीयता धोरण',
      requiresReview: true,
      bodyEn: `DRAFT — REQUIRES LEGAL & CHARTERED ACCOUNTANT REVIEW BEFORE LIVE PUBLICATION.

1. Overview
SNEHRA (Pune, Maharashtra, India) respects your privacy and collects only the personal information necessary to respond to product enquiries, bespoke customisation requests, and appointment bookings.

2. Information We Collect
When you submit an enquiry or booking request, we may collect your name, preferred contact method, phone number or email address, design preferences, and optional reference images you voluntarily upload. We do not collect unnecessary sensitive personal data.

3. Legal Framework (India)
This draft is prepared with reference to the Digital Personal Data Protection Act, 2023 (DPDP Act) and applicable rules/commencement notifications once notified. Separate consent is requested where required, without pre-selected checkboxes.

4. Your Rights
You may request access to, correction of, or deletion of your personal data, or withdraw optional consent at any time by contacting our Grievance Officer once contact details are published.

5. Retention & Children's Privacy
Enquiry records are retained only as long as necessary for consultation fulfilment and statutory obligations. Our services are not directed at individuals under 18 years of age.`,
      bodyMr: `मसुदा — प्रत्यक्ष प्रकाशनापूर्वी कायदेशीर व चार्टर्ड अकाउंटंट तपासणी आवश्यक.

स्नेहरा (पुणे, महाराष्ट्र, भारत) तुमच्या गोपनीयतेचा आदर करते. आम्ही केवळ चौकशी, सानुकूलन विनंती आणि भेटीच्या बुकिंगसाठी आवश्यक तीच वैयक्तिक माहिती संकलित करतो. डेटा दुरुस्ती किंवा हटवण्याच्या विनंतीसाठी कृपया आमच्या तक्रार निवारण अधिकाऱ्याशी संपर्क साधा.`,
    },
    {
      slug: 'terms-and-conditions',
      titleEn: 'Terms and Conditions',
      titleMr: 'अटी व शर्ती',
      requiresReview: true,
      bodyEn: `DRAFT — REQUIRES LEGAL REVIEW BEFORE LIVE PUBLICATION.

1. Catalogue & Quotations
Designs displayed on the SNEHRA website represent our handcrafted collections. Where prices are marked "Price on Enquiry", formal quotations are issued separately based on verified metal weight, applicable reference gold/silver rates, making charges, gemstone charges, and GST.

2. Hallmarking & Purity
Purity and hallmarking compliance declarations (including BIS hallmarking norms where applicable) must be verified and approved by the business owner before retail sale.

3. Intellectual Property
All original brand marks, written copy, and bespoke sketches remain the intellectual property of SNEHRA.`,
      bodyMr: `मसुदा — प्रत्यक्ष प्रकाशनापूर्वी कायदेशीर तपासणी आवश्यक.

संकेतस्थळावरील दागिन्यांच्या डिझाइन्ससाठी प्रत्यक्ष दर हे वजन, अद्ययावत सोन्या-चांदीचे दर, मजुरी आणि लागू जीएसटी यानुसार स्वतंत्र कोटेशनद्वारे कळवले जातील.`,
    },
    {
      slug: 'cookie-policy',
      titleEn: 'Cookie Policy',
      titleMr: 'कुकी धोरण',
      requiresReview: true,
      bodyEn: `DRAFT — REQUIRES LEGAL REVIEW.

Essential cookies/storage are used solely for core functionality such as language preference (English/Marathi), wishlist storage in your browser, and remembering your consent choice. Non-essential analytics or third-party embeds remain blocked unless you explicitly opt in. You may withdraw or update consent anytime via the Cookie Settings link in the footer.`,
      bodyMr: `मसुदा — आवश्यक कुकीज फक्त भाषा निवड, विशलिस्ट आणि तुमच्या संमतीची नोंद ठेवण्यासाठी वापरल्या जातात.`,
    },
    {
      slug: 'return-and-refund-policy',
      titleEn: 'Return, Exchange & Refund Policy',
      titleMr: 'परतावा आणि एक्सचेंज धोरण',
      requiresReview: true,
      bodyEn: `DRAFT — REQUIRES LEGAL & CA REVIEW.

Final return, buyback, exchange, and refund terms for gold jewellery and custom-made pieces will be published here once approved by the SNEHRA owner, legal advisor, and chartered accountant under the Consumer Protection Act and applicable E-Commerce Rules.`,
      bodyMr: `मसुदा — सोन्याच्या दागिन्यांसाठी अंतिम परतावा व एक्सचेंज अटी कायदेशीर मंजुरीनंतर येथे प्रसिद्ध केल्या जातील.`,
    },
    {
      slug: 'shipping-policy',
      titleEn: 'Shipping and Delivery Policy',
      titleMr: 'वितरण धोरण',
      requiresReview: true,
      bodyEn: `DRAFT — REQUIRES LEGAL & LOGISTICS REVIEW.

Insured courier timelines, packaging verification, identity checks upon delivery, and in-store pickup options for Pune will be detailed here before enabling online order fulfilment.`,
      bodyMr: `मसुदा — विमायुक्त वितरण आणि पुणे दालनातून संकलनाची माहिती प्रत्यक्ष विक्री सुरू होण्यापूर्वी अद्ययावत केली जाईल.`,
    },
    {
      slug: 'cancellation-policy',
      titleEn: 'Cancellation Policy',
      titleMr: 'रद्द करण्याचे धोरण',
      requiresReview: true,
      bodyEn: `DRAFT — REQUIRES LEGAL REVIEW.

Terms governing cancellation of standard enquiries, showroom appointments, and bespoke gold commissions (before and after artisan fabrication begins) must be reviewed by counsel and updated by the owner.`,
      bodyMr: `मसुदा — सानुकूल ऑर्डर आणि भेटी रद्द करण्याबाबतच्या अटी कायदेशीर सल्ल्यानंतर अद्ययावत केल्या जातील.`,
    },
    {
      slug: 'grievance-redressal',
      titleEn: 'Grievance Redressal',
      titleMr: 'तक्रार निवारण',
      requiresReview: true,
      bodyEn: `DRAFT — REQUIRES OWNER & LEGAL DETAILS BEFORE PUBLICATION.

In accordance with Indian Consumer Protection (E-Commerce) Rules and DPDP Act requirements, a named Grievance Officer with a verified email address, postal address in Pune, Maharashtra, and acknowledgment timeline will be published here once finalised by the Primary Owner.

Grievance Officer Name: To be updated
Email: To be updated
Address: Pune, Maharashtra, India`,
      bodyMr: `मसुदा — तक्रार निवारण अधिकाऱ्याचे नाव, ईमेल आणि पत्ता मालकाद्वारे अद्ययावत करणे बाकी आहे.`,
    },
  ];

  for (const page of legalDefaults) {
    await db.insert(legalPages).values(page).onConflictDoNothing({ target: legalPages.slug });
  }

  // 6. Default Pricing Rule placeholders (transparent, zero invented gold rates)
  const rules = [
    {
      purity: '24K',
      defaultMakingChargePerGramInr: '0.00',
      defaultGstPercent: '3.00',
      formulaNote: 'Configure verified making charges per gram in Admin → Pricing.',
    },
    {
      purity: '22K',
      defaultMakingChargePerGramInr: '0.00',
      defaultGstPercent: '3.00',
      formulaNote: 'Configure verified making charges per gram in Admin → Pricing.',
    },
    {
      purity: '18K',
      defaultMakingChargePerGramInr: '0.00',
      defaultGstPercent: '3.00',
      formulaNote: 'Configure verified making charges per gram in Admin → Pricing.',
    },
  ];
  for (const rule of rules) {
    await db.insert(pricingRules).values(rule).onConflictDoNothing({ target: pricingRules.purity });
  }

  // 7. Security settings defaults
  const secDefaults = [
    { key: 'mfa_enforced_admins', value: 'true', description: 'Require MFA policy notice for Super Admin & Owner accounts' },
    { key: 'session_timeout_minutes', value: '60', description: 'Idle session timeout policy in minutes' },
    { key: 'rate_expiry_hours', value: '24', description: 'Hide manual reference metal rates after expiry window' },
    { key: 'max_upload_mb', value: '8', description: 'Maximum permitted image upload size in megabytes' },
  ];
  for (const s of secDefaults) {
    await db.insert(securitySettings).values(s).onConflictDoNothing({ target: securitySettings.key });
  }

  // Note: Offers table intentionally starts empty (no fake discounts/urgency)
  const offerCount = await db.select({ count: sql<number>`count(*)::int` }).from(offers);
  void offerCount;
}
