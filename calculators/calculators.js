(function () {
  const Units = typeof window !== "undefined" ? window.PalladiumUnits : null;
  const Finance = typeof window !== "undefined" ? window.PalladiumFinance : null;
  const EnginesV1 = typeof window !== "undefined" ? window.PalladiumEnginesV1 : null;
  const ReportMod = typeof window !== "undefined" ? window.PalladiumReport : null;
  const DashboardMod = typeof window !== "undefined" ? window.PalladiumDashboard : null;

  const fmt = (n) => {
    if (Units && typeof Units.formatMoneyToman === "function") {
      return Units.formatMoneyToman(n, "TOMAN");
    }
    const v = Math.round(Number(n) || 0);
    return (v < 0 ? "منفی " : "") + Math.abs(v).toLocaleString("fa-IR") + " تومان";
  };

  const fmtShort = (n) => {
    if (Units && typeof Units.formatShortToman === "function") {
      return Units.formatShortToman(n);
    }
    if (!Number.isFinite(n)) return "—";
    const sign = n < 0 ? "-" : "";
    const abs = Math.abs(n);
    if (abs >= 1e9) return sign + (abs / 1e9).toFixed(2).replace(/\.00$/, "") + " میلیارد";
    if (abs >= 1e6) return sign + Math.round(abs / 1e6).toLocaleString("fa-IR") + " میلیون";
    return sign + Math.round(abs).toLocaleString("fa-IR") + " تومان";
  };

  const fmtM2 = (n) =>
    Units && typeof Units.formatArea === "function"
      ? Units.formatArea(n)
      : (Number(n) || 0).toLocaleString("fa-IR", { maximumFractionDigits: 2 }) + " م²";

  const parseRawNumber = (val) => {
    if (Units && typeof Units.parseNumber === "function") {
      return Units.parseNumber(val);
    }
    const cleaned = String(val == null ? "" : val)
      .replace(/[۰-۹]/g, (d) => "۰۱۲۳۴۵۶۷۸۹".indexOf(d))
      .replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d))
      .replace(/٬|,/g, "")
      .replace(/٫|\//g, ".")
      .replace(/[^0-9.-]/g, "");
    if (cleaned === "" || cleaned === "-" || cleaned === ".") return NaN;
    const parsed = parseFloat(cleaned);
    return Number.isFinite(parsed) ? parsed : NaN;
  };

  const num = (id) => {
    const el = document.getElementById(id);
    if (!el) return 0;
    const parsed = parseRawNumber(el.value);
    return Number.isFinite(parsed) ? Math.min(parsed, 1e15) : 0;
  };

  const hasVal = (id) => {
    const el = document.getElementById(id);
    return Boolean(el && String(el.value || "").trim() !== "");
  };

  function formatMoneyGrouping(raw) {
    const s = String(raw == null ? "" : raw)
      .replace(/[0-9]/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[d])
      .replace(/[٠-٩]/g, (d) => "۰۱۲۳۴۵۶۷۸۹"["٠١٢٣٤٥٦٧٨٩".indexOf(d)])
      .replace(/٬|,/g, "")
      .replace(/[^۰-۹-]/g, "");
    const neg = s.startsWith("-") ? "-" : "";
    const digits = s.replace(/-/g, "");
    return neg + digits.replace(/\B(?=([۰-۹]{3})+(?![۰-۹]))/g, "٬");
  }

  function calcLoanPmt(principal, annualRatePct, months) {
    if (Finance && typeof Finance.calcLoanPmt === "function") {
      return Finance.calcLoanPmt(principal, annualRatePct, months);
    }
    if (principal <= 0 || months <= 0) return 0;
    const r = annualRatePct / 12 / 100;
    if (r === 0) return principal / months;
    const factor = Math.pow(1 + r, months);
    return (principal * (r * factor)) / (factor - 1);
  }

  function calcIrrAnnualWithMeta(cashFlows) {
    if (Finance && typeof Finance.calcIrrAnnual === "function") {
      return Finance.calcIrrAnnual(cashFlows);
    }
    if (!cashFlows.some((v) => v > 0) || !cashFlows.some((v) => v < 0)) {
      return { irrAnnualPct: null, warning: null };
    }
    let low = -0.9;
    let high = 1.5;
    const npv = (rate) => cashFlows.reduce((acc, cf, t) => acc + cf / Math.pow(1 + rate, t), 0);
    for (let i = 0; i < 120; i++) {
      const mid = (low + high) / 2;
      const val = npv(mid);
      if (Math.abs(val) < 1e-2) return { irrAnnualPct: (Math.pow(1 + mid, 12) - 1) * 100, warning: null };
      if (val > 0) low = mid;
      else high = mid;
    }
    return { irrAnnualPct: (Math.pow(1 + (low + high) / 2, 12) - 1) * 100, warning: null };
  }

  const uiState = {
    level: "quick",
    priceBasis: "PRESENT_VALUE",
    solveFor: "PROFIT",
    isPartnership: false,
    loanEnabled: false,
    cashFlowRows: [],
    draftValues: {},
    lastWarnings: [],
    lastVersion: EnginesV1?.ENGINE_VERSION || "1.1.0-compat"
  };

  const LEVELS = [
    { id: "quick", label: "دم‌دستی" },
    { id: "deal", label: "معامله و مذاکره" },
    { id: "contractor", label: "پیمانکار و اجرا" },
    { id: "engineering", label: "مهندسی و مالی" }
  ];

  function computeBuilderAreas() {
    const useType = document.getElementById("b_use_type")?.value || uiState.draftValues.b_use_type || "mixed";
    const landArea = num("b_land_area");
    const densityPct = num("b_density_pct");
    const floorsUp = Math.max(0, num("b_floors_up"));
    const commonFloors = Math.max(0, num("b_parking_floors"));

    const stairLandingM2 = Math.max(0, num("b_stair_landing_m2"));
    const overhangM2 = Math.max(0, num("b_overhang_m2"));

    const parkingCount = Math.max(0, num("b_parking_count"));
    const storageCount = Math.max(0, num("b_storage_count"));
    const parkingM2 = Math.max(0, num("b_parking_m2"));
    const storageM2 = Math.max(0, num("b_storage_m2"));

    const floorArea = landArea * (densityPct / 100);
    const totalBuilt = floorArea * (floorsUp + commonFloors) + overhangM2;
    const commonArea = floorArea * commonFloors + stairLandingM2;
    const parkingStorageM2 = parkingCount * parkingM2 + storageCount * storageM2;

    const commercialM2 = useType === "residential" ? 0 : Math.max(0, num("b_commercial_m2"));
    const residentialNetM2 = hasVal("b_units_net_m2")
      ? Math.max(0, num("b_units_net_m2"))
      : Math.max(0, floorArea * floorsUp - commonArea - parkingStorageM2 - commercialM2);

    const totalSellableM2 = residentialNetM2 + commercialM2 + parkingStorageM2;

    return {
      useType,
      totalBuilt,
      commonArea,
      stairLandingM2,
      overhangM2,
      residentialNetM2,
      commercialM2,
      parkingStorageM2,
      totalSellableM2
    };
  }

  function computeUtilitiesCost() {
    return num("b_meter_water") + num("b_meter_sewage") + num("b_meter_elec") + num("b_meter_gas");
  }

  function buildBuilderResultUsingEngine() {
    const areas = computeBuilderAreas();
    const duration = Math.max(1, num("b_months") || 12);
    const allStagesManual =
      hasVal("b_structure_cost") &&
      hasVal("b_masonry_cost") &&
      hasVal("b_mep_cost") &&
      hasVal("b_finishing_cost");

    const engineInput = {
      landArea: num("b_land_area"),
      densityPct: num("b_density_pct"),
      floorsUp: num("b_floors_up"),
      commonFloors: num("b_parking_floors"),
      stairLandingM2: areas.stairLandingM2,
      overhangM2: areas.overhangM2,
      parkingCount: num("b_parking_count"),
      parkingM2: num("b_parking_m2"),
      storageCount: num("b_storage_count"),
      storageM2: num("b_storage_m2"),
      useType: areas.useType,
      commercialM2: areas.commercialM2,
      unitsNetM2Manual: hasVal("b_units_net_m2") ? num("b_units_net_m2") : null,
      months: duration,
      priceBasis: uiState.priceBasis,
      infMonthlyPct: num("b_inf_m"),
      contingencyPct: num("b_contingency"),
      stagesManual: allStagesManual
        ? {
            structure: num("b_structure_cost"),
            masonry: num("b_masonry_cost"),
            mep: num("b_mep_cost"),
            finishing: num("b_finishing_cost")
          }
        : null,
      costPerM2: num("b_cost_m2"),
      isPartnership: uiState.isPartnership,
      ownerSharePct: num("b_owner_share"),
      balavaz: num("b_balavaz"),
      reloc: num("b_reloc"),
      landPricePerM2: num("b_land_price"),
      landTaxPct: num("b_land_tax"),
      meterWater: num("b_meter_water"),
      meterSewage: num("b_meter_sewage"),
      meterElec: num("b_meter_elec"),
      meterGas: num("b_meter_gas"),
      violationFine: num("b_violation_fine"),
      permitFee: num("b_permit_fee"),
      designFee: num("b_design_fee"),
      salePricePerM2: num("b_sale_price_m2"),
      commSalePricePerM2: num("b_comm_sale_price_m2"),
      presalePct: num("b_presale_pct"),
      presaleDiscPct: num("b_presale_disc"),
      sellTaxPct: num("b_sell_tax"),
      commPct: num("b_comm_pct"),
      loanEnabled: uiState.loanEnabled,
      loanAmt: num("b_loan_amt"),
      loanRatePct: num("b_loan_rate"),
      loanGraceMonths: num("b_loan_grace"),
      loanTermMonths: num("b_loan_term")
    };

    const res = EnginesV1.computeBuilder(engineInput);
    uiState.lastWarnings = res.warnings || [];
    uiState.lastVersion = res.engineVersion || uiState.lastVersion;

    let cum = 0;
    uiState.cashFlowRows = (res.cashFlows || []).map((net, m) => {
      cum += net;
      return {
        month: m,
        inflow: net > 0 ? net : 0,
        outflow: net < 0 ? Math.abs(net) : 0,
        cum
      };
    });

    const tag = allStagesManual ? "دستی هم‌تراز" : "خودکار";
    const rows = [
      ["زیربنای کل (خودکار)", fmtM2(res.areas.totalBuilt)],
      ["مشاعات (شامل سرپله)", fmtM2(res.areas.commonArea)],
      ["پیش‌آمدگی به گذر", fmtM2(areas.overhangM2)],
      [
        "مسکونی / تجاری / پارکینگ و انبار",
        fmtM2(res.areas.residentialNetM2) +
          " / " +
          fmtM2(res.areas.commercialM2) +
          " / " +
          fmtM2(res.areas.parkingStorageM2)
      ],
      ["متراژ قابل فروش نهایی", fmtM2(res.areas.effectiveSellable)],
      ["جمع کنتورها (آب/فاضلاب/برق/گاز)", fmt(res.utilitiesCost)],
      ["اسکلت (" + tag + ")", fmt(res.stagesAdjusted.structure)],
      ["سفت‌کاری (" + tag + ")", fmt(res.stagesAdjusted.masonry)],
      ["تأسیسات (" + tag + ")", fmt(res.stagesAdjusted.mep)],
      ["نازک‌کاری (" + tag + ")", fmt(res.stagesAdjusted.finishing)],
      ["هزینه ساخت کل", fmt(res.inflatedConstruct)],
      ["درآمد ناخالص پس از کسورات", fmt(res.grossRev - res.sellCosts)],
      ["کسری نقدینگی", fmt(res.liquidityDeficit)],
      [
        "IRR سالانه / ROI",
        (res.irrAnnualPct !== null ? res.irrAnnualPct.toFixed(1) + "٪" : "—") +
          " / " +
          res.roiPct.toFixed(1) +
          "٪"
      ],
      ["نسخه موتور", uiState.lastVersion]
    ];

    if (uiState.lastWarnings.length > 0) {
      rows.push(["هشدار موتور", uiState.lastWarnings.join(" | ")]);
    }

    return {
      rows,
      totalLabel: "سود/زیان خالص برآوردی",
      totalVal: fmt(res.netProfit),
      stickySummary: {
        col1Label: "قابل فروش",
        col1Val: fmtM2(res.areas.effectiveSellable),
        col2Label: "هزینه کل",
        col2Val: fmtShort(res.totalCost),
        col3Label: "ROI",
        col3Val: res.roiPct.toFixed(1) + "%",
        warning: res.warnings[0] || ""
      }
    };
  }

  const configs = {
    commission: {
      title: "۱. محاسبه کمیسیون",
      levels: {
        quick: ["c_deal", "c_rate"],
        deal: ["c_deal", "c_rate", "c_vat"],
        contractor: ["c_deal", "c_rate", "c_vat"],
        engineering: ["c_deal", "c_rate", "c_vat"]
      },
      fields: [
        { id: "c_deal", label: "مبلغ مبنای محاسبه (تومان)", val: "", help: "مبلغ مبنا را طبق توافق یا ضابطه مربوط وارد کنید." },
        { id: "c_rate", label: "درصد کمیسیون هر طرف (%)", val: "", decimal: true, help: "درصد مصوب اتحادیه را وارد کنید؛ عدد پیش‌فرض ندارد." },
        { id: "c_vat", label: "مالیات بر ارزش افزوده (%)", val: "", decimal: true, help: "در صورت شمول، نرخ قانونی روز را وارد کنید." }
      ],
      compute() {
        const deal = num("c_deal");
        const ratePct = num("c_rate");
        const vatPct = num("c_vat");
        const note = ["توجه", "نرخ نهایی و مالیات را با مرجع رسمی روز تطبیق دهید"];
        if (EnginesV1 && typeof EnginesV1.computeCommission === "function") {
          const r = EnginesV1.computeCommission({ deal, ratePct, vatPct });
          uiState.lastWarnings = r.warnings || [];
          uiState.lastVersion = r.engineVersion || uiState.lastVersion;
          if (!r.each) return { rows: [note], totalLabel: "نتیجه", totalVal: "مبلغ و درصد را وارد کنید" };
          return {
            rows: [
              ["حق‌الزحمه هر طرف", fmt(r.each)],
              ["مالیات هر طرف", fmt(r.vat)],
              ["پرداختی هر طرف", fmt(r.totalEach)],
              note
            ],
            totalLabel: "جمع دو طرف با مالیات",
            totalVal: fmt(r.totalBothParties)
          };
        }
        const each = (deal * ratePct) / 100;
        const vat = (each * vatPct) / 100;
        if (!each) return { rows: [note], totalLabel: "نتیجه", totalVal: "مبلغ و درصد را وارد کنید" };
        return {
          rows: [["حق‌الزحمه هر طرف", fmt(each)], ["مالیات هر طرف", fmt(vat)], ["پرداختی هر طرف", fmt(each + vat)], note],
          totalLabel: "جمع دو طرف با مالیات",
          totalVal: fmt((each + vat) * 2)
        };
      }
    },

    builder: {
      title: "۲. امکان‌سنجی و برآورد پروژه (مسکونی / تجاری–مسکونی)",
      customRender: true,
      levels: {
        quick: [
          "b_use_type", "b_land_area", "b_density_pct", "b_floors_up", "b_parking_floors",
          "b_commercial_m2", "b_stair_landing_m2", "b_overhang_m2",
          "b_parking_count", "b_parking_m2", "b_storage_count", "b_storage_m2",
          "b_area", "b_cost_m2", "b_sale_price_m2", "b_comm_sale_price_m2"
        ],
        deal: [
          "b_use_type", "b_land_area", "b_density_pct", "b_floors_up", "b_parking_floors",
          "b_units_net_m2", "b_commercial_m2", "b_stair_landing_m2", "b_overhang_m2",
          "b_parking_count", "b_parking_m2", "b_storage_count", "b_storage_m2", "b_area",
          "b_land_price", "b_owner_share", "b_balavaz", "b_reloc",
          "b_violation_fine", "b_sale_price_m2", "b_comm_sale_price_m2",
          "b_presale_pct", "b_presale_disc", "b_target_roi"
        ],
        contractor: [
          "b_use_type", "b_land_area", "b_density_pct", "b_floors_up", "b_parking_floors",
          "b_stair_landing_m2", "b_overhang_m2", "b_parking_count", "b_parking_m2",
          "b_storage_count", "b_storage_m2", "b_area",
          "b_permit_fee", "b_design_fee", "b_violation_fine",
          "b_meter_water", "b_meter_sewage", "b_meter_elec", "b_meter_gas",
          "b_structure_cost", "b_masonry_cost", "b_mep_cost", "b_finishing_cost",
          "b_cost_m2", "b_contingency"
        ],
        engineering: [
          "b_use_type", "b_land_area", "b_density_pct", "b_floors_up", "b_parking_floors",
          "b_units_net_m2", "b_commercial_m2", "b_stair_landing_m2", "b_overhang_m2",
          "b_parking_count", "b_parking_m2", "b_storage_count", "b_storage_m2", "b_area", "b_units",
          "b_land_price", "b_land_tax", "b_owner_share", "b_balavaz", "b_reloc",
          "b_permit_fee", "b_design_fee", "b_violation_fine",
          "b_meter_water", "b_meter_sewage", "b_meter_elec", "b_meter_gas",
          "b_structure_cost", "b_masonry_cost", "b_mep_cost", "b_finishing_cost",
          "b_cost_m2", "b_contingency",
          "b_sale_price_m2", "b_comm_sale_price_m2",
          "b_presale_pct", "b_presale_disc", "b_sell_tax", "b_comm_pct", "b_target_roi",
          "b_months", "b_inf_m", "b_loan_amt", "b_loan_rate", "b_loan_grace", "b_loan_term"
        ]
      },
      fields: [
        { id: "b_use_type", label: "نوع کاربری ساختمان", val: "mixed", options: [["mixed", "تجاری – مسکونی"], ["residential", "مسکونی"], ["commercial", "تجاری"]], help: "در تجاری–مسکونی، قیمت فروش تجاری و مسکونی جداگانه محاسبه می‌شود." },
        { id: "b_land_area", label: "متراژ زمین (متر مربع)", val: "", decimal: true, help: "مساحت کل زمین طبق سند." },
        { id: "b_density_pct", label: "درصد تراکم / سطح اشغال (%)", val: "", decimal: true, help: "درصد مبنای محاسبه زیربنای هر طبقه." },
        { id: "b_floors_up", label: "تعداد طبقات روی همکف", val: "", decimal: true, help: "تعداد طبقات بالای همکف." },
        { id: "b_parking_floors", label: "تعداد طبقات مشاعات / پارکینگ عمومی", val: "", decimal: true, help: "از متراژ قابل فروش کسر می‌شود." },
        { id: "b_units_net_m2", label: "متراژ مفید مسکونی (متر مربع؛ اختیاری)", val: "", decimal: true, help: "خالی بماند از تفکیک طبقات برآورد می‌شود." },
        { id: "b_commercial_m2", label: "متراژ مفید تجاری (متر مربع)", val: "", decimal: true, help: "مجموع متراژ واحدهای تجاری." },
        { id: "b_stair_landing_m2", label: "متراژ سرپله (متر مربع)", val: "", decimal: true, help: "مجموع متراژ سرپله/پاگرد در محاسبه مشاعات لحاظ می‌شود." },
        { id: "b_overhang_m2", label: "مجموع پیش‌آمدگی به گذر / بالکن / کنسول (متر مربع)", val: "", decimal: true, help: "کنترل ضابطه احتساب پیش‌آمدگی با شهرداری ضروری است." },
        { id: "b_parking_count", label: "تعداد پارکینگ اختصاصی", val: "", decimal: true, help: "جزو بخش اختصاصی/قابل فروش ملک." },
        { id: "b_parking_m2", label: "متراژ هر پارکینگ (متر مربع؛ اعشاری مجاز)", val: "", decimal: true, help: "مثال: 11.5 یا ۱۱٫۵." },
        { id: "b_storage_count", label: "تعداد انبار اختصاصی", val: "", decimal: true, help: "جزو بخش اختصاصی/قابل فروش ملک." },
        { id: "b_storage_m2", label: "متراژ هر انبار (متر مربع؛ اعشاری مجاز)", val: "", decimal: true, help: "مثال: 3.5 یا ۳٫۵." },
        { id: "b_area", label: "زیربنای کل (خودکار)", val: "", auto: true, help: "خودکار از زمین × تراکم × مجموع طبقات + پیش‌آمدگی حساب می‌شود." },
        { id: "b_units", label: "تعداد واحد", val: "", decimal: true, help: "تعداد کل واحدهای پروژه." },
        { id: "b_land_price", label: "قیمت هر متر زمین (تومان)", val: "", help: "در خرید نقدی وارد می‌شود." },
        { id: "b_land_tax", label: "مالیات و هزینه انتقال زمین (%)", val: "", decimal: true, help: "درصد هزینه‌های انتقال زمین." },
        { id: "b_owner_share", label: "سهم مالک در مشارکت (%)", val: "", decimal: true, help: "درصد سهم مالک از کل متراژ قابل فروش." },
        { id: "b_balavaz", label: "بلاعوض مشارکت (تومان)", val: "", help: "مبلغ بلاعوض پرداختی به مالک." },
        { id: "b_reloc", label: "هزینه اسکان مالک (تومان)", val: "", help: "هزینه اسکان مالک در طول ساخت." },
        { id: "b_permit_fee", label: "عوارض شهرداری و تراکم (تومان)", val: "", help: "عوارض صدور پروانه و تراکم." },
        { id: "b_design_fee", label: "طراحی، نظام مهندسی و نقشه‌ها (تومان)", val: "", help: "هزینه طراحی، محاسبات و نظارت." },
        { id: "b_violation_fine", label: "جریمه‌های خلافی شهرداری / ماده ۱۰۰ (تومان)", val: "", help: "برآورد جریمه‌های خلافی یا اضافه‌بنا." },
        { id: "b_meter_water", label: "هزینه کنتور و انشعاب آب (تومان)", val: "", help: "مجموع انشعاب و کنتورهای آب." },
        { id: "b_meter_sewage", label: "هزینه فاضلاب (تومان)", val: "", help: "حق انشعاب و هزینه فاضلاب." },
        { id: "b_meter_elec", label: "هزینه کنتور و انشعاب برق (تومان)", val: "", help: "مجموع کنتورهای برق." },
        { id: "b_meter_gas", label: "هزینه کنتور و انشعاب گاز (تومان)", val: "", help: "مجموع انشعاب و کنتورهای گاز." },
        { id: "b_structure_cost", label: "هزینه تا پایان اسکلت (تومان)", val: "", help: "اگر هر ۴ مرحله دستی پر شوند، جمع ساخت از همان‌ها گرفته می‌شود." },
        { id: "b_masonry_cost", label: "هزینه سفت‌کاری و دیوارچینی (تومان)", val: "", help: "مرحله دوم ساخت." },
        { id: "b_mep_cost", label: "هزینه تأسیسات مکانیکی و برقی (تومان)", val: "", help: "مرحله سوم ساخت." },
        { id: "b_finishing_cost", label: "هزینه نازک‌کاری و تحویل (تومان)", val: "", help: "مرحله چهارم ساخت." },
        { id: "b_cost_m2", label: "هزینه کل ساخت هر متر زیربنا (تومان)", val: "", help: "مبنای سریع وقتی هر ۴ مرحله دستی پر نشده باشند." },
        { id: "b_contingency", label: "ذخیره احتیاطی ساخت (%)", val: "", decimal: true, help: "درصد اطمینان برای نوسانات ساخت." },
        { id: "b_sale_price_m2", label: "قیمت فروش هر متر مسکونی/پارکینگ (تومان)", val: "", help: "قیمت فروش هر متر مربع مسکونی." },
        { id: "b_comm_sale_price_m2", label: "قیمت فروش هر متر تجاری (تومان)", val: "", help: "در کاربری تجاری یا تجاری–مسکونی استفاده می‌شود." },
        { id: "b_presale_pct", label: "درصد پیش‌فروش (%)", val: "", decimal: true, help: "درصد متراژ پیش‌فروش." },
        { id: "b_presale_disc", label: "تخفیف پیش‌فروش (%)", val: "", decimal: true, help: "تخفیف نسبت به قیمت روز." },
        { id: "b_sell_tax", label: "مالیات و عوارض فروش (%)", val: "", decimal: true, help: "درصد مالیات/عوارض فروش." },
        { id: "b_comm_pct", label: "کمیسیون و بازاریابی فروش (%)", val: "", decimal: true, help: "درصد هزینه فروش." },
        { id: "b_target_roi", label: "سود هدف برای محاسبه معکوس (%)", val: "", decimal: true, help: "درصد سود هدف." },
        { id: "b_months", label: "مدت کل پروژه (ماه)", val: "", decimal: true, help: "مدت اجرا تا فروش." },
        { id: "b_inf_m", label: "نرخ تورم ماهانه ساخت (%)", val: "", decimal: true, help: "در حالت «با تورم ماهانه» اعمال می‌شود." },
        { id: "b_loan_amt", label: "مبلغ وام ساخت (تومان)", val: "", help: "مبلغ تسهیلات." },
        { id: "b_loan_rate", label: "نرخ سود سالانه وام (%)", val: "", decimal: true, help: "نرخ سود سالانه." },
        { id: "b_loan_grace", label: "دوره تنفس وام (ماه)", val: "", decimal: true, help: "دوره تنفس." },
        { id: "b_loan_term", label: "دوره بازپرداخت وام (ماه)", val: "", decimal: true, help: "تعداد اقساط." }
      ],
      compute() {
        if (EnginesV1 && typeof EnginesV1.computeBuilder === "function") {
          return buildBuilderResultUsingEngine();
        }
        const areas = computeBuilderAreas();
        const duration = Math.max(1, num("b_months") || 12);
        const infRate = uiState.priceBasis === "PRESENT_VALUE" ? 0 : Math.max(0, num("b_inf_m")) / 100;
        const contFactor = 1 + num("b_contingency") / 100;
        const baseConstruct = areas.totalBuilt * num("b_cost_m2");
        let inflatedConstruct = 0;
        const cfArr = [];
        for (let m = 1; m <= duration; m++) {
          const c = (baseConstruct / duration) * Math.pow(1 + infRate, m - 1) * contFactor;
          inflatedConstruct += c;
          cfArr.push(-c);
        }
        const landCost = uiState.isPartnership
          ? num("b_balavaz") + num("b_reloc")
          : num("b_land_area") * num("b_land_price") * (1 + num("b_land_tax") / 100);
        const totalCost = landCost + computeUtilitiesCost() + num("b_permit_fee") + num("b_design_fee") + num("b_violation_fine") + inflatedConstruct;
        const grossRev = areas.totalSellableM2 * num("b_sale_price_m2");
        const netProfit = grossRev - totalCost;
        const irrMeta = calcIrrAnnualWithMeta([-(landCost + computeUtilitiesCost()), ...cfArr, grossRev]);
        uiState.lastWarnings = irrMeta.warning ? [irrMeta.warning] : [];
        return {
          rows: [
            ["زیربنای کل", fmtM2(areas.totalBuilt)],
            ["هزینه ساخت کل", fmt(inflatedConstruct)],
            ["IRR سالانه", irrMeta.irrAnnualPct !== null ? irrMeta.irrAnnualPct.toFixed(1) + "٪" : "—"]
          ],
          totalLabel: "سود/زیان خالص برآوردی",
          totalVal: fmt(netProfit)
        };
      }
    },

    seller: {
      title: "۳. محاسبه خالص دریافتی فروشنده",
      levels: { quick: ["s_price", "s_mortgage", "s_comm"], deal: ["s_price", "s_mortgage", "s_tax_muni", "s_comm", "s_holdback"], contractor: ["s_price", "s_mortgage", "s_tax_muni", "s_comm", "s_holdback"], engineering: ["s_price", "s_mortgage", "s_tax_muni", "s_comm", "s_holdback"] },
      fields: [
        { id: "s_price", label: "مبلغ فروش ملک (تومان)", val: "", help: "ثمن معامله." },
        { id: "s_mortgage", label: "مانده وام یا رهن (تومان)", val: "", help: "مبلغ کسرشونده بابت وام یا رهن." },
        { id: "s_tax_muni", label: "مالیات و عوارض/تسویه (تومان)", val: "", help: "مالیات و عوارض قانونی." },
        { id: "s_comm", label: "کمیسیون فروشنده (تومان)", val: "", help: "حق‌الزحمه مشاور." },
        { id: "s_holdback", label: "مبلغ نگهداری‌شده بابت تعهدات (تومان)", val: "", help: "وجه بلوکه‌شده تا تحویل یا سند." }
      ],
      compute() {
        const input = { price: num("s_price"), mortgage: num("s_mortgage"), taxMuni: num("s_tax_muni"), comm: num("s_comm"), holdback: num("s_holdback") };
        const r = EnginesV1?.computeSellerNet ? EnginesV1.computeSellerNet(input) : {
          deductions: input.mortgage + input.taxMuni + input.comm,
          netBeforeHoldback: input.price - (input.mortgage + input.taxMuni + input.comm),
          immediateNet: input.price - (input.mortgage + input.taxMuni + input.comm) - input.holdback,
          warnings: []
        };
        uiState.lastWarnings = r.warnings || [];
        return {
          rows: [["مبلغ فروش ملک", fmt(input.price)], ["کسورات", fmt(r.deductions)], ["خالص پس از کسورات", fmt(r.netBeforeHoldback)], ["نگهداری‌شده بابت تعهدات", fmt(input.holdback)]],
          totalLabel: "خالص نقدی در دسترس فروشنده",
          totalVal: fmt(r.immediateNet)
        };
      }
    },

    rawflip: {
      title: "۴. خرید آپارتمان خام، تکمیل و فروش مجدد",
      levels: { quick: ["r_buy", "r_finish", "r_sell"], deal: ["r_buy", "r_finish", "r_side_cost", "r_sell"], contractor: ["r_buy", "r_finish", "r_side_cost", "r_sell"], engineering: ["r_buy", "r_finish", "r_side_cost", "r_sell"] },
      fields: [
        { id: "r_buy", label: "قیمت خرید واحد خام (تومان)", val: "", help: "قیمت خرید اولیه." },
        { id: "r_finish", label: "هزینه تکمیل (تومان)", val: "", help: "هزینه تکمیل و تجهیز." },
        { id: "r_side_cost", label: "هزینه‌های جانبی و انتقال (تومان)", val: "", help: "کمیسیون و هزینه‌های جانبی." },
        { id: "r_sell", label: "قیمت فروش واحد تکمیل‌شده (تومان)", val: "", help: "قیمت فروش نهایی." }
      ],
      compute() {
        const input = { buy: num("r_buy"), finish: num("r_finish"), sideCost: num("r_side_cost"), sell: num("r_sell") };
        const r = EnginesV1?.computeRawFlip ? EnginesV1.computeRawFlip(input) : {
          totalInvested: input.buy + input.finish + input.sideCost,
          netProfit: input.sell - (input.buy + input.finish + input.sideCost),
          roiPct: (input.buy + input.finish + input.sideCost) > 0 ? ((input.sell - (input.buy + input.finish + input.sideCost)) / (input.buy + input.finish + input.sideCost)) * 100 : 0,
          warnings: []
        };
        uiState.lastWarnings = r.warnings || [];
        return {
          rows: [["خرید خام", fmt(input.buy)], ["هزینه تکمیل", fmt(input.finish)], ["هزینه‌های جانبی", fmt(input.sideCost)], ["جمع سرمایه", fmt(r.totalInvested)], ["بازده نسبی سرمایه", r.roiPct.toFixed(1) + " درصد"]],
          totalLabel: "سود خالص برآوردی",
          totalVal: fmt(r.netProfit)
        };
      }
    },

    installment: {
      title: "۵. زمان‌بندی اقساط و تعهدات قرارداد",
      levels: { quick: ["i_total", "i_down_pct", "i_deed_pct"], deal: ["i_total", "i_down_pct", "i_deed_pct", "i_handover_pct"], contractor: ["i_total", "i_down_pct", "i_deed_pct", "i_handover_pct"], engineering: ["i_total", "i_down_pct", "i_deed_pct", "i_handover_pct"] },
      fields: [
        { id: "i_total", label: "مبلغ کل قرارداد (تومان)", val: "", help: "مبلغ کل مبایعه‌نامه." },
        { id: "i_down_pct", label: "پیش‌پرداخت قرارداد (%)", val: "", decimal: true, help: "درصد پرداختی هنگام قرارداد." },
        { id: "i_deed_pct", label: "پرداخت انتقال سند (%)", val: "", decimal: true, help: "درصد پرداختی در دفترخانه." },
        { id: "i_handover_pct", label: "پرداخت تحویل ملک (%)", val: "", decimal: true, help: "درصد پرداختی هنگام تحویل." }
      ],
      compute() {
        const input = { total: num("i_total"), downPct: num("i_down_pct"), deedPct: num("i_deed_pct"), handoverPct: num("i_handover_pct") };
        const r = EnginesV1?.computeInstallment ? EnginesV1.computeInstallment(input) : null;
        if (r && !r.valid) {
          uiState.lastWarnings = r.warnings || [];
          return { rows: [["خطا", "جمع درصدها بیش از ۱۰۰ است"]], totalLabel: "محاسبه انجام نشد", totalVal: "درصدها را اصلاح کنید" };
        }
        const p4 = r ? r.finalPct : Math.max(0, 100 - (input.downPct + input.deedPct + input.handoverPct));
        return {
          rows: [
            ["پیش‌پرداخت (" + input.downPct + "%)", fmt(r ? r.amounts.down : input.total * (input.downPct / 100))],
            ["انتقال سند (" + input.deedPct + "%)", fmt(r ? r.amounts.deed : input.total * (input.deedPct / 100))],
            ["تحویل ملک (" + input.handoverPct + "%)", fmt(r ? r.amounts.handover : input.total * (input.handoverPct / 100))],
            ["قسط نهایی (" + p4 + "%)", fmt(r ? r.amounts.final : input.total * (p4 / 100))]
          ],
          totalLabel: "مجموع کل قرارداد",
          totalVal: fmt(input.total)
        };
      }
    },

    rent: {
      title: "۶. تبدیل رهن و اجاره",
      levels: { quick: ["n_dep", "n_rent", "n_new"], deal: ["n_dep", "n_rent", "n_new", "n_rate"], contractor: ["n_dep", "n_rent", "n_new", "n_rate"], engineering: ["n_dep", "n_rent", "n_new", "n_rate"] },
      fields: [
        { id: "n_dep", label: "ودیعه فعلی (تومان)", val: "", help: "مبلغ رهن فعلی." },
        { id: "n_rent", label: "اجاره ماهانه فعلی (تومان)", val: "", help: "اجاره ماهانه فعلی." },
        { id: "n_new", label: "ودیعه دلخواه (تومان)", val: "", help: "رهن پیشنهادی جدید." },
        { id: "n_rate", label: "نرخ تبدیل ماهانه (%)", val: "", decimal: true, help: "نرخ تبدیل توافقی." }
      ],
      compute() {
        const input = { deposit: num("n_dep"), rent: num("n_rent"), newDeposit: num("n_new"), monthlyRatePct: num("n_rate") };
        const r = EnginesV1?.computeRentConversion ? EnginesV1.computeRentConversion(input) : null;
        const eq = r ? r.equivalentRent : input.rent + input.deposit * (input.monthlyRatePct / 100);
        const nr = r ? r.newRent : eq - input.newDeposit * (input.monthlyRatePct / 100);
        const fullDep = r ? r.equivalentFullDeposit : input.monthlyRatePct > 0 ? eq / (input.monthlyRatePct / 100) : null;
        return {
          rows: [["اجاره معادل بدون ودیعه", fmt(eq)], ["رهن کامل معادل", fullDep != null ? fmt(fullDep) : "—"], ["ودیعه دلخواه", fmt(input.newDeposit)]],
          totalLabel: "اجاره ماهانه جدید",
          totalVal: nr >= 0 ? fmt(nr) : "ودیعه از رهن کامل بیشتر است"
        };
      }
    },

    rentcom: {
      title: "۷. کمیسیون رهن و اجاره",
      levels: { quick: ["r_type", "r_dep", "r_rent"], deal: ["r_type", "r_dep", "r_rent", "r_rate", "r_vat"], contractor: ["r_type", "r_dep", "r_rent", "r_conv", "r_rate", "r_vat"], engineering: ["r_type", "r_dep", "r_rent", "r_conv", "r_rate", "r_vat"] },
      fields: [
        { id: "r_type", label: "نوع قرارداد", val: "plus", options: [["full", "رهن کامل"], ["plus", "رهن و اجاره"], ["pure", "اجاره صرف"], ["renew", "تمدید اجاره"]], help: "در تمدید ضریب ۰٫۱ اعمال می‌شود." },
        { id: "r_dep", label: "مبلغ رهن (تومان)", val: "", help: "مبلغ ودیعه." },
        { id: "r_rent", label: "اجاره ماهانه (تومان)", val: "", help: "اجاره ماهانه." },
        { id: "r_conv", label: "اجاره معادل هر یک میلیون رهن (تومان)", val: "", help: "نرخ تبدیل عرف یا مصوب." },
        { id: "r_rate", label: "ضریب کمیسیون از اجاره یک ماه (%)", val: "", decimal: true, help: "ضریب مصوب." },
        { id: "r_vat", label: "مالیات بر ارزش افزوده (%)", val: "", decimal: true, help: "در صورت شمول مالیات." }
      ],
      compute() {
        const input = {
          contractType: document.getElementById("r_type")?.value || "plus",
          deposit: num("r_dep"),
          rent: num("r_rent"),
          convPerMillion: num("r_conv"),
          ratePct: num("r_rate"),
          vatPct: num("r_vat")
        };
        const r = EnginesV1?.computeRentCommission ? EnginesV1.computeRentCommission(input) : null;
        if (!r || !r.base) return { rows: [["توجه", "مبلغ رهن یا اجاره را وارد کنید"]], totalLabel: "نتیجه", totalVal: "—" };
        return {
          rows: [
            ["اجاره ماهانه معادل رهن", fmt(r.equivalentRentFromDeposit)],
            ["مبنای محاسبه", fmt(r.base)],
            ["کمیسیون هر طرف", fmt(r.each)],
            ["مالیات هر طرف", fmt(r.vat)],
            ["پرداختی هر طرف", fmt(r.totalEach)]
          ],
          totalLabel: "جمع دو طرف با مالیات",
          totalVal: fmt(r.totalBothParties)
        };
      }
    }
  };

  let activeKey = "commission";
  const inputPanel = document.getElementById("input-panel");
  const resTitle = document.getElementById("res-title");
  const resRows = document.getElementById("res-rows");
  const resTotal = document.getElementById("res-total");
  const errorBox = document.getElementById("error-summary");
  const pngPreview = document.getElementById("png-preview");
  const pngDownloadLink = document.getElementById("png-download-link");
  const stickyBar = document.getElementById("mobile-sticky-summary");
  const cfDrawer = document.getElementById("cf-drawer");

  function syncReportSnapshot(title, rows, totalLabel, totalVal) {
    if (!ReportMod || typeof ReportMod.buildReportPayload !== "function") return;
    window.PalladiumLastReport = ReportMod.buildReportPayload({
      title,
      engineVersion: uiState.lastVersion,
      outputs: rows.map((r) => ({ label: r[0], value: r[1] })).concat([{ label: totalLabel, value: totalVal }]),
      warnings: uiState.lastWarnings,
      sources: [{ name: "بانک ضرایب و استعلام محلی", recordedAt: "ثبت‌نشده / دستی" }]
    });
  }

  function renderDescriptionsGuide() {
    const guideEl = document.getElementById("guide");
    const desc = window.CALC_DESCRIPTIONS;
    if (!guideEl || !desc || !desc.calculators) return;
    const order = ["commission", "builder", "seller", "rawflip", "installment", "rent", "rentcom"];
    const sectionsHtml = order
      .map((key) => {
        const item = desc.calculators[key];
        if (!item) return "";
        const tipsHtml = Array.isArray(item.tips) && item.tips.length ? `<ul class="cg-tips">${item.tips.map((t) => `<li>${t}</li>`).join("")}</ul>` : "";
        return `<section id="${item.id}" class="cg"><h2>${item.title}</h2><p>${item.summary}</p>${tipsHtml}</section>`;
      })
      .join("");
    guideEl.innerHTML = `<h2>${desc.meta?.title || "راهنمای استفاده از ماشین‌حساب آنلاین املاک"}</h2><p>${desc.meta?.intro || ""}</p>${sectionsHtml}<p class="cg-disclaimer">${desc.meta?.disclaimer || ""}</p>`;
  }

  function jumpToField(fieldId) {
    const el = document.getElementById(fieldId);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    el.classList.add("field-invalid-flash");
    setTimeout(() => {
      el.focus({ preventScroll: true });
      if (typeof el.select === "function") el.select();
    }, 250);
    setTimeout(() => el.classList.remove("field-invalid-flash"), 2500);
  }

  function validateActiveCalc(cfg) {
    const errors = [];
    const req = (id, msg) => { if (!hasVal(id) || num(id) <= 0) errors.push({ id, msg }); };
    if (activeKey === "commission") { req("c_deal", "مبلغ مبنای معامله وارد نشده است."); req("c_rate", "درصد کمیسیون هر طرف وارد نشده است."); }
    else if (activeKey === "builder") { req("b_land_area", "متراژ زمین وارد نشده است."); req("b_density_pct", "درصد تراکم وارد نشده است."); req("b_floors_up", "تعداد طبقات وارد نشده است."); }
    else if (activeKey === "seller") { req("s_price", "مبلغ فروش ملک وارد نشده است."); }
    else if (activeKey === "rawflip") { req("r_buy", "قیمت خرید خام وارد نشده است."); req("r_sell", "قیمت فروش وارد نشده است."); }
    else if (activeKey === "installment") { req("i_total", "مبلغ کل قرارداد وارد نشده است."); }
    else if (activeKey === "rent") { req("n_rate", "نرخ تبدیل ماهانه وارد نشده است."); }
    else if (activeKey === "rentcom") { req("r_rate", "ضریب کمیسیون وارد نشده است."); }
    return errors;
  }

  function saveDraft(cfg) {
    cfg.fields.forEach((f) => {
      const el = document.getElementById(f.id);
      if (el) uiState.draftValues[f.id] = el.value;
    });
  }

  function syncAutoBuiltArea() {
    if (activeKey !== "builder") return;
    const areaEl = document.getElementById("b_area");
    if (!areaEl) return;
    const areas = computeBuilderAreas();
    areaEl.value = areas.totalBuilt > 0 ? areas.totalBuilt.toLocaleString("fa-IR", { maximumFractionDigits: 2 }) : "";
  }

  function renderLevelBar(cfg) {
    const bar = document.createElement("div");
    bar.className = "level-bar";
    bar.innerHTML = LEVELS.map((lv) => `<button type="button" class="lvl-btn ${uiState.level === lv.id ? "is-on" : ""}" data-level="${lv.id}">${lv.label}</button>`).join("");
    bar.querySelectorAll("[data-level]").forEach((btn) =>
      btn.addEventListener("click", () => { saveDraft(cfg); uiState.level = btn.getAttribute("data-level"); renderInputs(); })
    );
    return bar;
  }

  function renderBuilderToolbar(cfg) {
    const bar = document.createElement("div");
    bar.className = "builder-toolbar";
    bar.innerHTML = `
      <div class="bt-row">
        <button type="button" class="bt-chip ${uiState.priceBasis === "PRESENT_VALUE" ? "is-on" : ""}" data-basis="PRESENT_VALUE">قیمت امروز (ارزش فعلی)</button>
        <button type="button" class="bt-chip ${uiState.priceBasis === "NOMINAL_INFLATED" ? "is-on" : ""}" data-basis="NOMINAL_INFLATED">با تورم ماهانه</button>
        <label class="bt-check"><input type="checkbox" id="bt_partner" ${uiState.isPartnership ? "checked" : ""}/> مشارکت در ساخت</label>
        <label class="bt-check"><input type="checkbox" id="bt_loan" ${uiState.loanEnabled ? "checked" : ""}/> وام ساخت</label>
      </div>
    `;
    bar.querySelectorAll("[data-basis]").forEach((b) =>
      b.addEventListener("click", () => { saveDraft(cfg); uiState.priceBasis = b.getAttribute("data-basis"); renderInputs(); })
    );
    bar.querySelector("#bt_partner").addEventListener("change", (e) => { saveDraft(cfg); uiState.isPartnership = e.target.checked; renderInputs(); });
    bar.querySelector("#bt_loan").addEventListener("change", (e) => { uiState.loanEnabled = e.target.checked; renderInputs(); });
    return bar;
  }

  function renderInputs() {
    const cfg = configs[activeKey];
    const allowedIds = new Set((cfg.levels && cfg.levels[uiState.level]) || cfg.fields.map((f) => f.id));
    if (activeKey === "builder" && uiState.loanEnabled) {
      ["b_loan_amt", "b_loan_rate", "b_loan_grace", "b_loan_term"].forEach((id) => allowedIds.add(id));
    }
    inputPanel.innerHTML = "<h2 style='margin:0 0 10px;font-size:1.05rem;'>ورودی‌های محاسبه</h2>";
    inputPanel.appendChild(renderLevelBar(cfg));
    if (cfg.customRender) inputPanel.appendChild(renderBuilderToolbar(cfg));
    cfg.fields.filter((f) => allowedIds.has(f.id)).forEach((f) => {
      const wrap = document.createElement("div");
      wrap.className = "field";
      const lbl = document.createElement("label");
      lbl.setAttribute("for", f.id);
      lbl.textContent = f.label;
      wrap.appendChild(lbl);
      const inp = document.createElement(f.options ? "select" : "input");
      if (f.options) f.options.forEach((o) => inp.add(new Option(o[1], o[0])));
      else { inp.type = "text"; inp.inputMode = "decimal"; if (f.decimal) inp.dir = "ltr"; }
      inp.id = f.id;
      inp.value = uiState.draftValues[f.id] !== undefined ? uiState.draftValues[f.id] : f.val;
      if (f.auto) inp.readOnly = true;
      const isMoney = /تومان/.test(f.label);
      inp.addEventListener("input", () => {
        if (isMoney && !f.decimal) inp.value = formatMoneyGrouping(inp.value);
        uiState.draftValues[f.id] = inp.value;
        syncAutoBuiltArea();
        renderOutput();
      });
      inp.addEventListener("change", () => { uiState.draftValues[f.id] = inp.value; renderInputs(); });
      wrap.appendChild(inp);
      inputPanel.appendChild(wrap);
    });
    syncAutoBuiltArea();
    renderOutput();
  }

  function renderOutput() {
    const cfg = configs[activeKey];
    const out = cfg.compute();
    const errors = validateActiveCalc(cfg);
    resTitle.textContent = cfg.title;
    if (errorBox) {
      if (errors.length > 0) {
        errorBox.hidden = false;
        errorBox.innerHTML = "<strong>موارد نیازمند اصلاح:</strong>" + errors.map((e) => `<button type="button" class="err-jump-btn" data-jump="${e.id}">• ${e.msg}</button>`).join("");
        errorBox.querySelectorAll("[data-jump]").forEach((btn) => btn.addEventListener("click", () => jumpToField(btn.getAttribute("data-jump"))));
      } else { errorBox.hidden = true; errorBox.innerHTML = ""; }
    }
    resRows.innerHTML = out.rows.map((r) => '<div class="result-row"><span>' + r[0] + "</span><strong>" + r[1] + "</strong></div>").join("");
    resTotal.innerHTML = "<span>" + out.totalLabel + "</span><span>" + out.totalVal + "</span>";
    syncReportSnapshot(cfg.title, out.rows, out.totalLabel, out.totalVal);
    if (stickyBar && activeKey === "builder" && out.stickySummary) {
      const s = out.stickySummary;
      stickyBar.hidden = false;
      stickyBar.innerHTML = `<div class="sticky-grid"><div><small>${s.col1Label}</small><strong>${s.col1Val}</strong></div><div><small>${s.col2Label}</small><strong>${s.col2Val}</strong></div><div><small>${s.col3Label}</small><strong>${s.col3Val}</strong></div><button type="button" class="btn btn-primary" id="open-cf-btn">جریان نقدی</button></div>`;
      const openBtn = document.getElementById("open-cf-btn");
      if (openBtn && cfDrawer) openBtn.onclick = () => {
        const tbody = cfDrawer.querySelector("tbody");
        if (tbody) tbody.innerHTML = uiState.cashFlowRows.map((row) => `<tr><td>${row.month}</td><td>${fmtShort(row.inflow)}</td><td>${fmtShort(row.outflow)}</td><td>${fmtShort(row.cum)}</td></tr>`).join("");
        cfDrawer.hidden = false;
      };
    } else if (stickyBar) stickyBar.hidden = true;
    return out;
  }

  const closeCf = document.getElementById("close-cf-btn");
  if (closeCf && cfDrawer) closeCf.addEventListener("click", () => (cfDrawer.hidden = true));

  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      saveDraft(configs[activeKey]);
      document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      activeKey = btn.getAttribute("data-calc");
      pngPreview.style.display = "none";
      pngDownloadLink.style.display = "none";
      renderInputs();
    });
  });

  document.getElementById("reset-calc-btn")?.addEventListener("click", () => {
    uiState.draftValues = {};
    if (DashboardMod && typeof DashboardMod.clearLocalStorageData === "function") {
      DashboardMod.clearLocalStorageData(window.localStorage);
    }
    renderInputs();
  });

  document.querySelector("[data-print]")?.addEventListener("click", () => window.print());

  document.getElementById("export-png-btn")?.addEventListener("click", async () => {
    const out = renderOutput();
    if (document.fonts) await document.fonts.ready;
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    const rows = out.rows.concat([[out.totalLabel, out.totalVal]]);
    canvas.width = 900;
    canvas.height = 220 + rows.length * 64;
    ctx.direction = "rtl";
    ctx.textAlign = "right";
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, 900, canvas.height);
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(0, 0, 900, 84);
    ctx.font = "bold 24px Tahoma, sans-serif";
    ctx.fillStyle = "#fff";
    ctx.fillText("املاک پالادیوم — گزارش محاسبات", 860, 50, 820);
    let y = 130;
    rows.forEach((r) => {
      ctx.font = "16px Tahoma, sans-serif";
      ctx.fillStyle = "#475569";
      ctx.fillText(r[0], 860, y, 820);
      ctx.font = "bold 20px Tahoma, sans-serif";
      ctx.fillStyle = "#0f172a";
      ctx.fillText(r[1], 860, y + 28, 820);
      y += 64;
    });
    const dataUrl = canvas.toDataURL("image/png");
    pngPreview.src = dataUrl;
    pngPreview.style.display = "block";
    pngDownloadLink.href = dataUrl;
    pngDownloadLink.style.display = "inline-block";
  });

  if (typeof window !== "undefined") {
    window.PalladiumClearCalcStorage = () => DashboardMod?.clearLocalStorageData?.(window.localStorage);
  }

  renderDescriptionsGuide();
  renderInputs();
})();
