import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { getButton } from '../helpers'
import { reactive } from 'vue'
import CategoryBulkDeleteModal from '@/components/admin/catalog/CategoryBulkDeleteModal.vue'
import CategoryImportModal from '@/components/admin/catalog/CategoryImportModal.vue'
import ProductBulkActionsBar from '@/components/admin/catalog/ProductBulkActionsBar.vue'

/**
 * Component tests round 2 (issue #180): admin tables/forms —
 * category bulk delete + import modals and the product bulk-ops bar.
 *
 * The Pinia stores behind the modals are mocked (their own behaviour is
 * covered by tests/stores/adminCategoryBulk.spec.ts and
 * tests/stores/adminProductBulk.spec.ts); these specs pin the UI behaviour:
 * validation, stage transitions, emitted events and the payload wiring.
 */

const holder = vi.hoisted(() => ({
  category: null as unknown,
  product: null as unknown,
  canAllow: true
}))

vi.mock('@/stores/admin/categoryStore', () => ({
  useCategoryStore: () => holder.category
}))

vi.mock('@/stores/admin/productStore', () => ({
  useAdminProductStore: () => holder.product
}))

vi.mock('@/api/products', () => ({
  brandsApi: {
    list: vi.fn().mockResolvedValue({ count: 1, next: null, previous: null, results: [{ id: 7, name: 'Zayrah' }] })
  }
}))

vi.mock('@/composables/useAdminPermissions', () => ({
  ADMIN_PERMISSIONS: new Proxy({}, { get: (_target, key) => String(key) }),
  useAdminPermissions: () => ({
    // The Proxy above turns ADMIN_PERMISSIONS.setProductDiscount into its
    // key name, so that is the codename `can` receives here.
    can: (codename: string) =>
      holder.canAllow || codename === 'setProductDiscount'
  })
}))

interface CategoryStoreFake {
  bulkDeleteReport: Record<string, unknown> | null
  bulkBusy: boolean
  error: string
  importResult: Record<string, unknown> | null
  importing: boolean
  previewBulkDelete: ReturnType<typeof vi.fn>
  applyBulkDelete: ReturnType<typeof vi.fn>
  importCategories: ReturnType<typeof vi.fn>
  clearBulkDeleteReport: ReturnType<typeof vi.fn>
  clearImportResult: ReturnType<typeof vi.fn>
  clearError: ReturnType<typeof vi.fn>
}

interface ProductStoreFake {
  bulkPreview: Record<string, unknown> | null
  bulkBusy: boolean
  runBulkAction: ReturnType<typeof vi.fn>
  clearError: ReturnType<typeof vi.fn>
  clearBulkPreview: ReturnType<typeof vi.fn>
}

function freshCategoryStore(): CategoryStoreFake {
  return reactive({
    bulkDeleteReport: null as Record<string, unknown> | null,
    bulkBusy: false,
    error: '',
    importResult: null as Record<string, unknown> | null,
    importing: false,
    previewBulkDelete: vi.fn(),
    applyBulkDelete: vi.fn(),
    importCategories: vi.fn(),
    clearBulkDeleteReport: vi.fn(),
    clearImportResult: vi.fn(),
    clearError: vi.fn()
  })
}

function freshProductStore(): ProductStoreFake {
  return reactive({
    bulkPreview: null as Record<string, unknown> | null,
    bulkBusy: false,
    runBulkAction: vi.fn(),
    clearError: vi.fn(),
    clearBulkPreview: vi.fn()
  })
}

function categoryStore(): CategoryStoreFake {
  return holder.category as CategoryStoreFake
}

function productStore(): ProductStoreFake {
  return holder.product as ProductStoreFake
}

const dryRunReport = {
  dry_run: true,
  deleted_count: 1,
  skipped_count: 1,
  deleted: [{ id: 5, name: 'T-Shirts' }],
  skipped: [{ id: 6, name: 'Shoes', reasons: { HAS_PRODUCTS: '3 products still reference it' } }],
  not_found: [99]
}

const appliedReport = {
  dry_run: false,
  deleted_count: 1,
  skipped_count: 1,
  deleted: [{ id: 5, name: 'T-Shirts' }],
  skipped: [{ id: 6, name: 'Shoes', reasons: { HAS_PRODUCTS: '3 products still reference it' } }],
  not_found: []
}

const bulkPreviewReport = {
  dryRun: true,
  toChange: [{ id: 1, name: 'Linen Shirt', detail: 'warranty: none' }],
  unchanged: [],
  blocked: []
}

async function mountBulkDelete() {
  const wrapper = mount(CategoryBulkDeleteModal, {
    props: {
      show: false,
      targets: [{ id: 5, name: 'T-Shirts' }, { id: 6, name: 'Shoes' }]
    },
    global: { stubs: { teleport: true } }
  })
  // The preview runs on the show *change*, exactly like the real page flow.
  await wrapper.setProps({ show: true })
  return wrapper
}

describe('CategoryBulkDeleteModal', () => {
  beforeEach(() => {
    holder.category = freshCategoryStore()
    holder.product = freshProductStore()
  })

  it('previews the selection on open and reports deleted, skipped and not-found rows', async () => {
    const store = categoryStore()
    vi.mocked(store.previewBulkDelete).mockImplementation(async () => {
      store.bulkDeleteReport = dryRunReport
      return true
    })

    const wrapper = await mountBulkDelete()
    await flushPromises()

    expect(store.previewBulkDelete).toHaveBeenCalledWith([5, 6])
    expect(wrapper.text()).toContain('Would delete 1, skip 1')
    expect(wrapper.text()).toContain('Preview — nothing deleted yet')
    // Skipped rows spell out every reason.
    expect(wrapper.text()).toContain('Shoes')
    expect(wrapper.text()).toContain('HAS_PRODUCTS: 3 products still reference it')
    expect(wrapper.text()).toContain('Not found (1)')
  })

  it('applies the bulk delete on confirm and closes on Done', async () => {
    const store = categoryStore()
    vi.mocked(store.previewBulkDelete).mockImplementation(async () => {
      store.bulkDeleteReport = dryRunReport
      return true
    })
    vi.mocked(store.applyBulkDelete).mockImplementation(async () => {
      store.bulkDeleteReport = appliedReport
      return true
    })

    const wrapper = await mountBulkDelete()
    await flushPromises()

    // Pluralised action label for the 2-row selection.
    const action = wrapper.get('button[type="submit"]')
    expect(action.text()).toBe('Delete 2 categories')
    await action.trigger('submit')

    expect(store.applyBulkDelete).toHaveBeenCalledWith([5, 6])
    expect(wrapper.text()).toContain('Deleted 1, skipped 1')
    expect(wrapper.text()).toContain('Applied')
    expect(wrapper.emitted('applied')).toHaveLength(1)

    // Second submit closes the result stage.
    await wrapper.get('button[type="submit"]').trigger('submit')
    expect(wrapper.emitted('close')).toHaveLength(1)
    expect(store.applyBulkDelete).toHaveBeenCalledTimes(1)
  })

  it('disables the action while busy and before the preview arrives', async () => {
    const store = categoryStore()
    vi.mocked(store.previewBulkDelete).mockResolvedValue(false)

    const wrapper = await mountBulkDelete()
    await flushPromises()

    // The preview never produced a report: the action stays disabled.
    expect(wrapper.get('button[type="submit"]').attributes('disabled')).toBeDefined()

    store.bulkDeleteReport = dryRunReport
    store.bulkBusy = true
    await flushPromises()
    expect(wrapper.get('button[type="submit"]').attributes('disabled')).toBeDefined()
    expect(wrapper.text()).toContain('Checking…')
  })

  it('surfaces a store error and singularises the action label', async () => {
    const store = categoryStore()
    vi.mocked(store.previewBulkDelete).mockImplementation(async () => {
      store.error = 'Bulk delete preview failed'
      return false
    })

    const wrapper = mount(CategoryBulkDeleteModal, {
      props: { show: false, targets: [{ id: 5, name: 'T-Shirts' }] },
      global: { stubs: { teleport: true } }
    })
    await wrapper.setProps({ show: true })
    await flushPromises()

    expect(wrapper.text()).toContain('Bulk delete preview failed')
    expect(wrapper.get('button[type="submit"]').text()).toBe('Delete 1 category')
  })
})

describe('CategoryImportModal', () => {
  beforeEach(() => {
    holder.category = freshCategoryStore()
    holder.product = freshProductStore()
  })

  function mountImport() {
    return mount(CategoryImportModal, {
      props: { show: true },
      global: { stubs: { teleport: true } }
    })
  }

  function attachFile(wrapper: ReturnType<typeof mountImport>, file: File): void {
    const input = wrapper.get('input[type="file"]').element as HTMLInputElement
    Object.defineProperty(input, 'files', { value: [file], configurable: true })
  }

  it('rejects a missing file and an unsupported extension before touching the store', async () => {
    const store = categoryStore()
    const wrapper = mountImport()

    await wrapper.get('button[type="submit"]').trigger('submit')
    expect(wrapper.text()).toContain('Choose a CSV, JSON or XLSX file first.')
    expect(store.importCategories).not.toHaveBeenCalled()

    attachFile(wrapper, new File(['x'], 'cats.txt', { type: 'text/plain' }))
    await wrapper.get('input[type="file"]').trigger('change')
    await wrapper.get('button[type="submit"]').trigger('submit')
    expect(wrapper.text()).toContain('Only .csv, .json and .xlsx files can be imported.')
    expect(store.importCategories).not.toHaveBeenCalled()
  })

  it('imports a valid file with its detected kind and emits imported', async () => {
    const store = categoryStore()
    vi.mocked(store.importCategories).mockResolvedValue(true)

    const wrapper = mountImport()
    const file = new File(['name\nShirts'], 'cats.csv', { type: 'text/csv' })
    attachFile(wrapper, file)
    await wrapper.get('input[type="file"]').trigger('change')

    // The chosen file and its detected kind are shown before submitting.
    expect(wrapper.text()).toContain('cats.csv · CSV')

    await wrapper.get('button[type="submit"]').trigger('submit')
    expect(store.importCategories).toHaveBeenCalledWith('csv', file)
    expect(wrapper.emitted('imported')).toHaveLength(1)
  })

  it('shows the import result with per-row errors', async () => {
    const store = categoryStore()
    vi.mocked(store.importCategories).mockImplementation(async () => {
      store.importResult = {
        success: false,
        created: 1,
        errors: ['Row 2: parent_id 9 does not exist'],
        created_categories: ['Shirts']
      }
      return true
    })

    const wrapper = mountImport()
    attachFile(wrapper, new File(['x'], 'cats.json', { type: 'application/json' }))
    await wrapper.get('input[type="file"]').trigger('change')
    await wrapper.get('button[type="submit"]').trigger('submit')

    expect(wrapper.text()).toContain('Import finished with errors')
    expect(wrapper.text()).toContain('1 category created')
    expect(wrapper.text()).toContain('Row 2: parent_id 9 does not exist')
    expect(wrapper.text()).toContain('Shirts')
  })
})

describe('ProductBulkActionsBar', () => {
  beforeEach(() => {
    holder.category = freshCategoryStore()
    holder.product = freshProductStore()
    holder.canAllow = true
  })

  function mountBar() {
    return mount(ProductBulkActionsBar, {
      props: { selected: [{ id: 1, name: 'Linen Shirt' }, { id: 2, name: 'Silk Scarf' }] },
      global: { stubs: { teleport: true } }
    })
  }

  it('shows the selection size and emits clear', async () => {
    const wrapper = mountBar()
    expect(wrapper.text()).toContain('2 selected')

    await getButton(wrapper, 'Clear').trigger('click')
    expect(wrapper.emitted('clear')).toHaveLength(1)
  })

  it('hides the permission-gated bulk actions without the change_product permission', () => {
    holder.canAllow = false
    const wrapper = mountBar()

    expect(wrapper.text()).not.toContain('Set brand')
    expect(wrapper.text()).not.toContain('Set warranty')
    // The discount actions guard on their own custom permission and stay.
    expect(wrapper.text()).toContain('Set discount')
    expect(wrapper.text()).toContain('Remove discount')
  })

  it('previews a warranty change and applies it from the preview', async () => {
    const store = productStore()
    vi.mocked(store.runBulkAction).mockImplementation(async () => {
      store.bulkPreview = bulkPreviewReport
      return true
    })

    const wrapper = mountBar()
    await getButton(wrapper, 'Set warranty').trigger('click')

    await wrapper.get('input[placeholder="e.g. 1 Year"]').setValue('2 Years')
    await getButton(wrapper, 'Preview').trigger('submit')

    expect(store.runBulkAction).toHaveBeenCalledWith(
      [1, 2],
      { kind: 'warranty', warranty: '2 Years' },
      true
    )
    await flushPromises()

    // The dry-run preview states the target and offers the apply step.
    expect(wrapper.text()).toContain("Set warranty to '2 Years' on 2 products")
    expect(wrapper.text()).toContain('Will change (1)')
    await getButton(wrapper, 'Apply').trigger('submit')

    expect(store.runBulkAction).toHaveBeenCalledWith(
      [1, 2],
      { kind: 'warranty', warranty: '2 Years' },
      false
    )
    expect(wrapper.emitted('refresh')).toHaveLength(1)
  })

  it('runs the remove-discount action straight to the preview', async () => {
    const store = productStore()
    vi.mocked(store.runBulkAction).mockResolvedValue(true)

    const wrapper = mountBar()
    await getButton(wrapper, 'Remove discount').trigger('click')
    await flushPromises()

    expect(store.runBulkAction).toHaveBeenCalledWith(
      [1, 2],
      { kind: 'remove-discount' },
      true
    )
  })

  it('validates the discount form before previewing', async () => {
    const store = productStore()
    const wrapper = mountBar()
    await getButton(wrapper, 'Set discount').trigger('click')

    // Without a value the Preview action is disabled and the hint shows.
    expect(wrapper.text()).toContain('Fill the value and give both dates (or neither).')
    expect(getButton(wrapper, 'Preview').attributes('disabled')).toBeDefined()
    expect(store.runBulkAction).not.toHaveBeenCalled()
  })
})
