# التوثيق الشامل لنظام إدارة المخازن (WMS — Warehouse Management System)

هذا الملف مخصص حصرياً لمديول **إدارة المخازن والمخزون (WMS)** داخل نظام الـ ERP، ويشرح الفكرة العامة، العلاقات بين الجداول والمديولات الأخرى، مسار العمليات والمحاسبة، وكل ما تم تنفيذه والتحقق منه في الباك إند والفرونت إند.

---

## 1. الفكرة العامة لنظام المخازن (System Overview & Architecture)

تم تصميم مديول الـ **WMS** كنظام فرعي معزول وقابل للتوسع (**Additive & Isolated Subsystem**) تحت بادئة الجداول `wms_*` ومسارات الـ API `/api/v1/wms/*` ومسارات الواجهة `/[locale]/wms/*`، بحيث يتكامل مع مديولات الـ ERP القائمة (الشركات، الموظفين، الأقسام، دليل الحسابات، القيود، والفترات المحاسبية) **بدون المساس** ببيانات أو منطق الموارد البشرية والرواتب والحضور والانصراف أو التعديل على `User.role` ENUM.

### المبادئ الأساسية للتصميم

1. **فصل المستندات عن دفتر الحركات والأرصدة (Document vs Ledger & Projection):**
   - المستخدم لا يعدل الأرصدة (`wms_stock_balances`) أو متوسط التكلفة (`wms_warehouse_product_costs`) يدوياً على الإطلاق.
   - كل عملية فعلية (استلام، صرف، تحويل، تسوية، جرد، مرتجع، أو إعادة تقييم) تمر عبر المحرك المركزي `WmsLedgerService` داخل PostgreSQL Transaction مع أقفال صفوف حتمية (`FOR UPDATE` بترتيب موحد عبر `lockSlots`) وأقفال معاملات استشارية (`pg_try_advisory_xact_lock`).
   - تُسجَّل كل حركة داخل الجدول التاريخي الثابت غير القابل للتعديل أو الحذف `wms_stock_movements`.
   - في حالة العكس (**Reversal**)، لا تُحذف الحركة التاريخية بل تُنشأ حركة عكسية جديدة مربوطة بالحركة الأصلية عبر المفتاح الأجنبي `reversal_of_movement_id` وتنشئ قيداً محاسبياً عكسياً عبر `ReversalEngineService`.

2. **استراتيجية التسعير بالمتوسط المرجح المتحرك (Moving Weighted Average Cost — WAC):**
   - تُحسب وتُحفظ التكلفة الحالية وإجمالي قيمة المخزون **على مستوى `(warehouse_id + product_id)`** داخل جدول `wms_warehouse_product_costs`، وتشترك كل مواقع التخزين (`wms_locations`) لنفس الصنف داخل نفس المخزن في نفس متوسط التكلفة (`avg_unit_cost`) لمنع تضارب أو تكرار التقييم عبر الأرفف والمواقع.
   - القاعدة المحاسبية دقيقة لـ 2 منزلة عشرية لقيمة المخزون الإجمالية (`total_value`) بحيث يتطابق الرصيد الدفتري مع حساب الأصول في دليل الحسابات (`1301`) حتى مع الكسور، ويُشتق سعر الوحدة من `total_value / total_on_hand_qty`.
   - معادلة الاستلام:
     $$\text{New Average Cost} = \frac{\text{Old Total Value} + \text{Received Total Value}}{\text{Old Qty} + \text{Received Qty}}$$
   - **إعادة التقييم اليدوية (`Manual Revaluation`):** يمكن للمخولين (`revalue:stockCost`) تغيير التكلفة الحالية لكامل الكمية المتبقية لصنف داخل مخزن معين مع توثيق السبب والتاريخ والمستخدم في سجل ثابت `wms_cost_revaluations` وتوليد قيد فرق تقييم تلقائي.
   - **فصل سعر البيع عن التكلفة:** حقل `selling_price` على المنتج مستقل تماماً عن تكلفة المخزون المحاسبية (`current_unit_cost`).

3. **ضبط المخزون السالب والمنتجات غير المخزنية:**
   - المخزون السالب مرفوض افتراضياً (`allow_negative_stock = false`) ويرجع HTTP `422`.
   - الأصناف الخدمية/الاستهلاكية (`product_type = 'consumable'` أو `track_inventory = false`) تُمنع برمجياً من الدخول في أي مستند حركة مخزنية أو إعادة تقييم.

---

## 2. قاعدة البيانات والجداول والعلاقات (Tables & Relations)

يتكون النظام من **26 جدولاً** في PostgreSQL معرفين في `erb/database/wmsSchema.ts` ومسجلة علاقاتهم في `erb/database/Models/wms/relations.ts`.

### أ. مخطط العلاقات الكامل (ER Diagram)

```mermaid
erDiagram
    companies ||--o{ wms_settings : "company settings"
    companies ||--o{ wms_warehouses : "owns"
    work_locations ||--o{ wms_warehouses : "optional link"
    employees ||--o{ wms_warehouses : "manager"
    users ||--o{ wms_warehouse_assignments : "assigned as WAREHOUSE_MANAGER"
    wms_warehouses ||--o{ wms_warehouse_assignments : "scoped access"

    wms_warehouses ||--o{ wms_locations : "contains bins (MAIN default)"
    wms_locations ||--o{ wms_locations : "parent_location_id hierarchy"

    wms_product_categories ||--o{ wms_product_categories : "parent_id hierarchy"
    wms_product_categories ||--o{ wms_products : "categorizes"
    wms_units ||--o{ wms_products : "base_unit_id"
    wms_products ||--o{ wms_unit_conversions : "packaging conversions"
    wms_units ||--o{ wms_unit_conversions : "from/to unit"

    wms_warehouses ||--o{ wms_warehouse_product_costs : "WH+Product WAC"
    wms_products ||--o{ wms_warehouse_product_costs : "cost per WH"

    wms_warehouses ||--o{ wms_stock_balances : "balances"
    wms_locations ||--o{ wms_stock_balances : "bin qty"
    wms_products ||--o{ wms_stock_balances : "SKU qty"

    wms_warehouses ||--o{ wms_stock_movements : "immutable ledger"
    wms_locations ||--o{ wms_stock_movements : "bin movement"
    wms_products ||--o{ wms_stock_movements : "product movement"
    wms_stock_movements ||--o{ wms_stock_movements : "reversal_of_movement_id"

    wms_warehouses ||--o{ wms_cost_revaluations : "revaluation events"
    wms_products ||--o{ wms_cost_revaluations : "revalued SKU"
    journal_entries ||--o{ wms_cost_revaluations : "GL impact"

    wms_suppliers ||--o{ wms_goods_receipts : "supplies GRN"
    wms_goods_receipts ||--|{ wms_goods_receipt_items : "lines"
    wms_warehouses ||--o{ wms_goods_receipts : "receiving WH"

    wms_warehouses ||--o{ wms_stock_issues : "issuing WH"
    employees ||--o{ wms_stock_issues : "optional recipient"
    departments ||--o{ wms_stock_issues : "cost center"
    wms_stock_issues ||--|{ wms_stock_issue_items : "lines"

    wms_warehouses ||--o{ wms_stock_transfers : "source / destination WH"
    wms_stock_transfers ||--|{ wms_stock_transfer_items : "lines"

    wms_warehouses ||--o{ wms_physical_counts : "stock count"
    wms_physical_counts ||--|{ wms_physical_count_items : "counted lines"
    wms_physical_counts ||--o| wms_stock_adjustments : "generated_adjustment_id"
    wms_stock_adjustments ||--|{ wms_stock_adjustment_items : "lines"

    wms_stock_returns }o--o| wms_goods_receipts : "source_grn_id (purchase return)"
    wms_stock_returns }o--o| wms_stock_issues : "source_issue_id (issue return)"
    wms_stock_returns ||--|{ wms_stock_return_items : "lines"

    accounts ||--o{ wms_product_categories : "override inventory/COGS/adj GL"
    accounts ||--o{ wms_suppliers : "payable_account_id"
    journal_entries ||--o{ wms_goods_receipts : "journal / reversal JE"
    journal_entries ||--o{ wms_stock_issues : "journal / reversal JE"
    journal_entries ||--o{ wms_stock_transfers : "dispatch/receipt/reversal JEs"
    journal_entries ||--o{ wms_stock_adjustments : "journal / reversal JE"
    journal_entries ||--o{ wms_stock_returns : "journal / reversal JE"
```

### ب. جرد الجداول الـ 26 وعلاقتها ببعضها

#### 1) الإعدادات والبيانات الأساسية والصلاحيات (9 جداول)
| الجدول | المسؤولية | العلاقات الرئيسية (Relations) |
|---|---|---|
| `wms_settings` | سياسات المخازن وتوجيه الـ GL لكل شركة (أو افتراضي `company_id IS NULL`) | `Company`, `User` (`updated_by`) |
| `wms_warehouses` | المستودعات / المخازن | `Company`, `WorkLocation`, `Employee` (`manager_employee_id`), `WmsLocation`, `WmsWarehouseAssignment` |
| `wms_locations` | مواقع التخزين والأرفف (ينشأ `MAIN` تلقائياً عند إنشاء المخزن) | `WmsWarehouse`, self-relation `parentLocation` / `childLocations` |
| `wms_product_categories` | تصنيفات الأصناف الهرمية وتوجيه الحسابات الخاص بالتصنيف | `Company`, self-relation `parent`/`children`, `Account` (`inventory`, `cogs`, `adjustment`), `WmsProduct` |
| `wms_units` | وحدات القياس (مثل `PCS`, `BOX`, `CTN`, `KG`, `LTR`, `MTR`) | `Company`, `WmsProduct`, `WmsUnitConversion` |
| `wms_unit_conversions` | معاملات التحويل بين الوحدات (على مستوى الصنف أو عامة) | `WmsProduct`, `WmsUnit` (`fromUnit`, `toUnit`) |
| `wms_products` | دليل الأصناف (`SKU`, `barcode`, `base_unit_id`, `reorder_point`, `selling_price`, `image_url`) | `Company`, `WmsProductCategory`, `WmsUnit`, `WmsUnitConversion`, `WmsWarehouseProductCost`, `WmsStockBalance` |
| `wms_suppliers` | الموردون وربط حساب المورد | `Company`, `Account` (`payable_account_id`), `WmsGoodsReceipt`, `WmsStockReturn` |
| `wms_warehouse_assignments` | تعيين صلاحيات ملف **`WAREHOUSE_MANAGER`** (مدير مخزن) على مخازن محددة أو الكل | `User`, `WmsWarehouse`, `Company`, `User` (`assignedByUser`) |

#### 2) محرك المخزون والتكاليف والدفتر (5 جداول)
| الجدول | المسؤولية | العلاقات الرئيسية |
|---|---|---|
| `wms_document_sequences` | ترقيم تسلسلي آمن ضد التزامن بتوقيت القاهرة (`GRN-2026-00001`, `ISS`, `TRF`, `ADJ`, `CNT`, `PRT`, `IRT`, `MOV`, `REV`) | مستقل (يُحدَّث عبر UPSERT ذري داخل المعاملة) |
| `wms_warehouse_product_costs` | المتوسط المرجح المتحرك وإجمالي قيمة المخزون على مستوى `(warehouse_id, product_id)` | `WmsWarehouse`, `WmsProduct` |
| `wms_stock_balances` | أرصدة الكميات (`on_hand_qty`, `incoming_qty`, `reserved_qty`) حسب الموقع داخل المخزن | `WmsWarehouse`, `WmsLocation`, `WmsProduct` |
| `wms_stock_movements` | الدفتر التاريخي الثابت لكل حركات الإضافة/الصرف/التحويل/التقييم/العكس | `WmsWarehouse`, `WmsLocation`, `WmsProduct`, `WmsUnit`, `User`, self-relation `reversalOf` (`reversal_of_movement_id`) |
| `wms_cost_revaluations` | سجل أحداث إعادة التقييم اليدوية (التكلفة القديمة والجديدة والفرق والسبب) | `WmsWarehouse`, `WmsProduct`, `JournalEntry`, `WmsStockMovement`, `User` |

#### 3) المستندات التشغيلية وبنودها (12 جدولاً)
| مستند الرأس (Header) | جدول البنود (Items) | العلاقات الخاصة والمربوطة |
|---|---|---|
| `wms_goods_receipts` | `wms_goods_receipt_items` | استلام المشتريات: مرتبط بـ `WmsSupplier`, `WmsWarehouse`, `JournalEntry` (`journal_entry_id`, `reversal_journal_entry_id`) |
| `wms_stock_issues` | `wms_stock_issue_items` | الصرف المخزني (استهلاك، قسم، موظف، تلف): مرتبط بـ `Employee`, `Department`, `JournalEntry` + حقول الاعتماد (`submitted_by`, `approved_by`, `rejected_by`, `rejection_reason`) |
| `wms_stock_transfers` | `wms_stock_transfer_items` | التحويلات بين المخازن/المواقع: مرتبط بـ `sourceWarehouse`, `destinationWarehouse`, `dispatchJournalEntry`, مصفوفة `receipt_journal_entry_ids` JSONB للاستلام الجزئي المتعدد، ومصفوفة `reversal_journal_entry_ids` JSONB |
| `wms_physical_counts` | `wms_physical_count_items` | الجرد الفعلي للمخزون: يقارن المتوقع بالفعلي ويولّد تسوية مرتبطة عبر `generated_adjustment_id` |
| `wms_stock_adjustments` | `wms_stock_adjustment_items` | تسويات المخزون والرصيد الافتتاحي: مرتبط بـ `WmsPhysicalCount`, `JournalEntry`, وحقول الاعتماد (`submitted_by`, `approved_by`, `rejected_by`, `rejection_reason`) |
| `wms_stock_returns` | `wms_stock_return_items` | مرتجعات المشتريات ومرتجعات الصرف: مرتبط بـ `source_grn_id` / `source_issue_id`, `WmsSupplier`, `JournalEntry`, والبنود الأصلية `sourceGrnItem` / `sourceIssueItem` |

---

## 3. التكامل المحاسبي وسير العمل (Accounting & Workflows)

تُدار جميع القيود المحاسبية عبر `WmsAccountingService` باستخدام المحرك المركزي في الـ ERP (`AccountingPostingEngine` و`ReversalEngineService`) مع التحقق من فتح الفترة المحاسبية (`assertPeriodOpenForDate`) بتوقيت `Africa/Cairo` حتى عندما يكون `auto_post_gl = false`:

| العملية | القيد المحاسبي الافتراضي | ملاحظات العكس والأبعاد |
|---|---|---|
| **استلام بضاعة (GRN)** | مدين `1301` (المخزون أو حساب التصنيف) / دائن `2102` (GRNI) أو `2101` (ذمم المورد أو `payable_account_id`) | قابل للعكس بالكامل مع التحقق من توفر الكمية والرصيد |
| **صرف مخزني (Issue)** | مدين `54001` (تكلفة المنصرف أو حساب التصنيف، أو `54002` للتلف `scrap_damage`) / دائن `1301` | يُمرر `employee_id` و`department_id` إلى `JournalLine` للتحليل المالي |
| **تحويل بين مخزنين (2-Step)** | **عند الإرسال:** مدين `1302` (بضائع في الطريق) / دائن `1301`<br>**عند الاستلام:** مدين `1301` (بالسليم) + مدين `54002` (بالتالف) / دائن `1302` | يدعم الاستلام الجزئي على دفعات وتغيير موقع الاستلام `destination_location_id`؛ عند العكس تُعكس **كافة** قيود الاستلام والإرسال غير المعكوسة |
| **تحويل داخل نفس المخزن / مباشر (1-Step)** | السليم لا يولد قيداً (أو يعالج محلياً بدون `1302`)؛ وإذا وُجد **تالف** يسجل: مدين `54002` / دائن `1301` | يحافظ على مطابقة المخزون مع الأصول عند الفقد أثناء النقل الداخلي |
| **إعادة التقييم اليدوية** | زيادة: مدين `1301` / دائن `42001`<br>نقص: مدين `54002` / دائن `1301` | يطبق على إجمالي الكمية المتوفرة بالمخزن ويمنع إعادة التقييم إذا كانت الكمية صفراً |
| **تسويات وجرد وافتتاحي** | زيادة: مدين `1301` / دائن `42001` (أو `3201` للرصيد الافتتاحي)<br>عجز/تلف: مدين `54002` / دائن `1301` | يتبع إعداد `require_adjustment_approval` (تقديم -> اعتماد/رفض أو تأكيد مباشر) |
| **مرتجع مشتريات / مرتجع صرف** | **مرتجع مشتريات:** مدين `2102`/`2101` / دائن `1301`<br>**مرتجع صرف:** مدين `1301` / دائن `54001`/`54002` | يتحقق من الكمية القابلة للإرجاع ويمنع القيمة السالبة المتبقية غير الصالحة برفض `422` |

### إعدادات سير العمل الديناميكية (`wms_settings`)
- **`two_step_transfer`**: عند التفعيل (`true`) يعمل التحويل بخطوتين (إرسال إلى `in_transit` ثم استلام جزئي/كامل)؛ وعند الإيقاف (`false`) ينفذ التحويل مباشرة في خطوة واحدة إلى `received`.
- **`require_issue_approval`**: عند التفعيل (`true`) يمر إذن الصرف بمرحلة `submit -> approve / reject` ويُمنع تجاوزها عبر `/confirm` مباشرة؛ وعند الإيقاف (`false`) يُؤكد مباشرة.
- **`require_adjustment_approval`**: عند التفعيل (`true`) تمر التسويات اليدوية بمرحلة `submit -> approve / reject` (كما تُولَّد تسويات فروقات الجرد في حالة `pending_approval`).

---

## 4. الصلاحيات وعزل مديري المخازن (`WAREHOUSE_MANAGER`)

- لم يتم تعديل `enum_users_role` (`SUPER-ADMIN`, `ADMIN`, `HR`, `ACCOUNTING`, `EMPLOYEE`).
- تم تطبيق ملف **`WAREHOUSE_MANAGER` (مدير مخزن)** عبر جدول `wms_warehouse_assignments` ووسيط الحماية `wmsAuth.middleware.ts` مع **20 صلاحية تفصيلية** في `erb/src/modules/wms/wmsPermissions.ts`:
  - **صلاحيات تشغيلية وعرض (14):** `read:wmsDashboard`, `read:warehouses`, `manage:warehouses`, `read:products`, `manage:products`, `read:suppliers`, `manage:suppliers`, `read:stock`, `manage:stockReceipts`, `manage:stockIssues`, `manage:stockTransfers`, `manage:stockAdjustments`, `manage:stockReturns`, `read:wmsReports`.
  - **صلاحيات حساسة (6):** `approve:stockIssues`, `approve:stockAdjustments`, `revalue:stockCost`, `reverse:wmsDocuments`, `manage:wmsSettings`, `manage:wmsAssignments`.
- كل مسارات الـ WMS محمية عبر `auth.protectedRoutes + attachWmsContext + requireWmsPermission(...)` مع تطبيق `getWmsCompanyFilter`, `applyWarehouseScopeToWhere`, و`assertWarehouseAccess` لضمان رؤية وعمل مدير المخزن داخل مخازنه المعيّنة وشركته فقط.

---

## 5. كل ما تم تنفيذه في النظام (Backend + Frontend + Design + Tests)

### أ. الباك إند (`erb/`)
- **الخدمات (`erb/src/services/wms/`):**
  - `wmsLedger.service.ts`, `wmsCosting.service.ts`, `wmsAccounting.service.ts`, `wmsUnitConversion.service.ts`, `wmsDocumentNumber.service.ts` (توقيت القاهرة), `wmsGlAccounts.service.ts`, بالإضافة إلى `postingLock.service.ts` و`postingEngine.service.ts` (`pg_try_advisory_xact_lock`).
- **وحدات الـ API (`erb/src/modules/wms/`):**
  - `wms.routes.ts` (المسارات الكاملة تحت `/api/v1/wms/*` شاملة `/issues/:id/{submit,approve,reject}`, `/adjustments/:id/{submit,approve,reject,confirm}`, والتقارير مع `export=true`).
  - تحكم البيانات الأساسية وضوابط الأمان (`wmsMasterDataGuards.ts` لمنع تعديل `base_unit_id` أو حذف الأصناف/المواقع/المخازن المرتبطة برصيد أو حركات، والتحقق من رفع صور المنتجات بـ Joi في `wmsProducts.validation.ts`).
  - تحليلات لوحة التحكم والتقارير الخمسة (`wmsAccess.controller.ts` و`wmsReports.controller.ts`) عبر تجميعات SQL `GROUP BY` بدون حد `1000` حركة، وفصل تام بين الصرف المخزني والمبيعات (`hasSalesModule: false`).

### ب. الواجهات الأمامية (`newerp/`)
- **الشاشات تحت `newerp/app/[locale]/(main)/wms/`:**
  - لوحة التحكم والتحليلات (`wms/page.tsx`) + ودجت اللوحة الرئيسية (`MainDashboardWmsWidget.tsx`).
  - البيانات الأساسية: المخازن وتفاصيلها والمواقع (`warehouses`, `warehouses/[id]`), التصنيفات (`categories`), الوحدات والتحويلات (`units`), المنتجات وصورها وبطاقاتها (`products`, `products/[id]`), الموردون (`suppliers`), الإعدادات وصلاحيات مديري المخازن (`settings`).
  - التشغيل والعمليات: أرصدة وتقييم المخزون (`stock`, `stock/[productId]` مع مودال إعادة التقييم `RevalueStockModal`), سجل الحركات (`movements`), أذون الاستلام (`receipts`, `receipts/new`, `receipts/[id]`), أذون الصرف والاعتماد (`issues`, `issues/new`, `issues/[id]`), التحويلات (`transfers`, `transfers/new`, `transfers/[id]`), الجرد الفعلي (`counts`, `counts/new`, `counts/[id]`), التسويات والرصيد الافتتاحي وتعديل المسودة (`adjustments`, `adjustments/new`, `adjustments/[id]`), مرتجعات المشتريات والصرف (`returns/purchase/*`, `returns/issue/*`), والتقارير والتصدير إلى Excel (`reports`).
- **تحسين وتوحيد التصميم والتنسيق (UI Layout Alignment):**
  - توحيد الحاوية الخارجية في **كافة** صفحات ومكونات المخازن إلى `p-6` (بما فيها حالات التحميل والأخطاء وشاشات الإنشاء والتفاصيل والتقارير) حتى لا تلتصق الأزرار والعناوين بأعلى الشاشة.
  - توحيد استخدام `PageHeader` مع `breadcrumbs` كاملة في كل شاشات المخازن، ومحاذاة شريط أزرار الإجراءات (`DocumentActionBar` وزر الرجوع، أو أزرار العرض والتقارير في لوحة المخازن وأرصدة المخزون) بشكل متناسق مع بقية مديولات الـ ERP (`الموظفون`، `العقود`، `قيود اليومية`) مع الحفاظ على نفس نظام الألوان ودعم RTL/LTR بالكامل وتمرير `isAr={isAr}` لجميع مكونات `ListFilters`.

### ج. الاختبارات والتحقق التلقائي (`erb/tests/wms/`)
تم بناء وتشغيل 5 ملفات اختبار متكاملة (`19` اختباراً في `erb/tests/wms/`) تغطي:
1. `priority1.test.ts` (5/5): عكس قيود الاستلام الجزئي المتعدد، تغيير موقع الوجهة دون بقاء `incoming_qty` عالقة، محاسبة التالف في التحويل الداخلي (`DR 54002 / CR 1301`)، دقة الكسور والتطابق مع `1301` ومنع القيمة السالبة (`422`)، رابط `reversal_of_movement_id`، وأقفال PostgreSQL الاستشارية المتزامنة.
2. `costingAndReceipts.test.ts` (2/2): المتوسط المرجح المتحرك متعدد الأسعار والوحدات، إعادة التقييم اليدوية، ومنع العكس في فترة مقفولة حتى عند `auto_post_gl = false`.
3. `operationsAndSettings.test.ts` (3/3): تفعيل وتعطيل `two_step_transfer` و`require_issue_approval` و`require_adjustment_approval`، الجرد الفعلي، والمرتجعات مع مطابقة القيود والدفتر.
4. `masterDataAndGuards.test.ts` (5/5): البيانات الأساسية، تحقق رفع الصور بـ Joi، رفض المنتجات الاستهلاكية (`consumable`)، حماية الحذف وتغيير وحدة القياس، وعزل `WAREHOUSE_MANAGER`.
5. `dashboardReportsAndRegression.test.ts` (4/4): الفلاتر الزمنية الـ 7 للوحة التحكم، تجميع >1,000 حركة عبر SQL، التقارير الـ 5 والتصدير غير المقيد لـ 1000 صف، والتحقق من سلامة كل مديولات الـ ERP القائمة دون أي تراجع (`0` قيود غير متزنة).
