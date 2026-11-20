<script setup>
import { computed, ref, watch } from 'vue'
import { Plus, Search, Trash2, X } from 'lucide-vue-next'

const props = defineProps({
  form: { type: Object, required: true },
  clients: { type: Array, required: true },
  invoiceTotal: { type: Number, required: true },
  editing: { type: Boolean, default: false }
})

const emit = defineEmits(['close', 'submit', 'add-client'])
const clientSearch = ref('')
const showClientResults = ref(false)

watch(() => props.form.client, (client) => {
  clientSearch.value = client || ''
}, { immediate: true })

const matchingClients = computed(() => {
  const query = clientSearch.value.trim().toLowerCase()
  if (!query) return props.clients.slice(0, 6)
  return props.clients.filter((client) => `${client.name} ${client.company || ''} ${client.address || ''}`.toLowerCase().includes(query)).slice(0, 6)
})

function selectClient(client) {
  props.form.client = client.name
  props.form.email = client.email || ''
  props.form.address = client.address || ''
  clientSearch.value = client.name
  showClientResults.value = false
}

function addItem() {
  props.form.items.push({ description: '', quantity: 1, rate: 0 })
}

function removeItem(index) {
  if (props.form.items.length === 1) return
  props.form.items.splice(index, 1)
}
</script>

<template>
  <div class="fixed inset-0 z-[55] overflow-y-auto bg-[#102319]/35 p-4 backdrop-blur-sm" @click.self="emit('close')">
    <div class="mx-auto my-4 w-full max-w-4xl rounded-3xl bg-white p-6 shadow-2xl md:p-8">
      <div class="flex items-start justify-between">
        <div>
          <p class="mb-1 text-xs font-bold uppercase tracking-[.16em] text-forest">{{ editing ? 'Edit invoice' : 'New invoice' }}</p>
          <h2 class="font-display text-3xl font-extrabold tracking-tight">{{ editing ? `Update ${form.invoiceNumber}` : 'Build an invoice' }}</h2>
          <p class="mt-1 text-sm text-[#84938b]">{{ editing ? 'Update the invoice details, services, and payment terms.' : 'Choose a saved client, then add the services you provided.' }}</p>
        </div>
        <button @click="emit('close')" class="rounded-xl p-2 text-[#84938b] hover:bg-[#f1f5f2]" aria-label="Close invoice builder"><X :size="19" /></button>
      </div>

      <form @submit.prevent="emit('submit')" class="mt-8 space-y-8">
        <section>
          <div class="flex items-end justify-between gap-4"><div><h3 class="font-display text-xl font-extrabold">Client details</h3><p class="mt-1 text-sm text-[#84938b]">Search the clients you have already saved.</p></div><button v-if="!editing" type="button" @click="emit('add-client')" class="text-sm font-bold text-forest hover:underline">Add new client</button></div>
          <div class="relative mt-4"><Search :size="18" class="absolute left-4 top-1/2 -translate-y-1/2 text-[#91a097]" /><input v-model="clientSearch" required placeholder="Search by client name, company, or address..." class="w-full rounded-xl border border-[#dce6df] bg-white py-3.5 pl-11 pr-4 text-sm outline-none focus:border-forest" @focus="showClientResults = true" @input="showClientResults = true" /><div v-if="showClientResults && matchingClients.length" class="absolute left-0 right-0 top-full z-10 mt-2 overflow-hidden rounded-2xl border border-[#dce6df] bg-white p-2 shadow-xl"><button v-for="client in matchingClients" :key="client._id" type="button" @click="selectClient(client)" class="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left hover:bg-[#f2f8f3]"><span class="grid h-9 w-9 place-items-center rounded-full bg-[#e4f3e7] text-xs font-extrabold text-forest">{{ client.name.slice(0, 2).toUpperCase() }}</span><span><strong class="block text-sm">{{ client.name }}</strong><small class="text-xs text-[#84938b]">{{ client.company || client.address || 'Saved client' }}</small></span></button></div><p v-if="showClientResults && !matchingClients.length" class="mt-2 text-xs text-[#ad5947]">No saved client matches this search. Add the client first.</p></div>
          <div v-if="form.client" class="mt-3 flex items-center justify-between gap-3 rounded-xl bg-[#f2f8f3] px-4 py-3 text-sm"><span class="font-bold text-forest">Selected: {{ form.client }}</span><span class="text-[#718077]">{{ form.address || 'No address saved' }}</span></div>
        </section>

        <section><h3 class="font-display text-xl font-extrabold">Invoice details</h3><div class="mt-4 grid gap-4 md:grid-cols-[1.1fr_1.1fr_1.8fr_120px]"><label class="block"><span class="mb-1.5 block text-sm font-bold">Invoice number</span><input v-model="form.invoiceNumber" required placeholder="INV-2026-001" class="h-12 w-full rounded-xl border border-[#dce6df] px-4 text-sm outline-none focus:border-forest" /></label><label class="block"><span class="mb-1.5 block text-sm font-bold">Date of issue</span><input v-model="form.issueDate" required type="date" class="h-12 w-full rounded-xl border border-[#dce6df] px-4 text-sm outline-none focus:border-forest" /></label><label class="block"><span class="mb-1.5 block text-sm font-bold">Billing period</span><input v-model="form.billingPeriod" placeholder="July 1 – July 10, 2026" class="h-12 w-full rounded-xl border border-[#dce6df] px-4 text-sm outline-none focus:border-forest" /></label><label class="block"><span class="mb-1.5 block text-sm font-bold">Currency</span><select v-model="form.currency" class="h-12 w-full rounded-xl border border-[#dce6df] bg-white px-3 text-sm font-bold outline-none focus:border-forest"><option>USD</option><option>PHP</option><option>EUR</option><option>GBP</option></select></label></div></section>

        <section><div class="flex items-end justify-between gap-4"><div><h3 class="font-display text-xl font-extrabold">Service breakdown</h3><p class="mt-1 text-sm text-[#84938b]">Add each service or product as a separate line.</p></div><button type="button" @click="addItem" class="flex items-center gap-2 rounded-xl bg-[#eef6ef] px-3 py-2 text-sm font-bold text-forest hover:bg-[#e1f0e3]"><Plus :size="16" /> Add item</button></div><div class="mt-4 overflow-hidden rounded-2xl border border-[#dce6df]"><div class="hidden grid-cols-[1fr_110px_140px_44px] gap-3 bg-[#f0f5f1] px-4 py-3 text-xs font-bold uppercase tracking-wider text-[#718077] md:grid"><span>Description of service</span><span>Qty</span><span>Rate</span><span></span></div><div v-for="(item, index) in form.items" :key="index" class="grid gap-3 border-b border-[#edf1ee] p-4 last:border-0 md:grid-cols-[1fr_110px_140px_44px] md:items-center md:border-b md:p-3"><input v-model="item.description" required placeholder="Website design" class="rounded-xl border border-[#dce6df] px-3 py-2.5 text-sm outline-none focus:border-forest" /><input v-model="item.quantity" required type="number" min="1" placeholder="1" class="rounded-xl border border-[#dce6df] px-3 py-2.5 text-sm outline-none focus:border-forest" /><input v-model="item.rate" required type="number" min="0" placeholder="0.00" class="rounded-xl border border-[#dce6df] px-3 py-2.5 text-sm outline-none focus:border-forest" /><button type="button" @click="removeItem(index)" class="justify-self-end rounded-lg p-2 text-[#ad5947] hover:bg-[#fff3f0]" aria-label="Remove item"><Trash2 :size="17" /></button></div></div><div class="mt-4 flex justify-end"><div class="flex items-center gap-6 rounded-xl bg-[#f5faf6] px-4 py-3"><span class="text-sm font-bold text-[#718077]">Invoice total</span><strong class="font-display text-2xl font-extrabold text-forest">{{ new Intl.NumberFormat('en-US', { style: 'currency', currency: form.currency, maximumFractionDigits: 2 }).format(invoiceTotal) }}</strong></div></div></section>

        <section><div class="grid gap-4 md:grid-cols-2"><label class="block"><span class="mb-1.5 block text-sm font-bold">Due date</span><input v-model="form.due" required type="date" class="w-full rounded-xl border border-[#dce6df] px-4 py-3 text-sm outline-none focus:border-forest" /></label><label class="block"><span class="mb-1.5 block text-sm font-bold">Notes</span><input v-model="form.notes" placeholder="Thank you for your business." class="w-full rounded-xl border border-[#dce6df] px-4 py-3 text-sm outline-none focus:border-forest" /></label></div></section>
        <div class="flex flex-wrap justify-end gap-3 border-t border-[#edf1ee] pt-6"><button type="button" @click="emit('close')" class="rounded-xl px-5 py-3 text-sm font-bold text-[#6c7b72] hover:bg-[#f4f7f4]">Cancel</button><button type="submit" class="rounded-xl bg-forest px-6 py-3 text-sm font-bold text-white hover:bg-[#163b2d]">{{ editing ? 'Save changes' : 'Save draft invoice' }}</button></div>
      </form>
    </div>
  </div>
</template>
