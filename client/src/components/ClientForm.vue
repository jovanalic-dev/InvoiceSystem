<script setup>
import { X } from 'lucide-vue-next'

defineProps({
  form: { type: Object, required: true },
  editing: { type: Boolean, default: false }
})

const emit = defineEmits(['close', 'submit', 'delete'])
</script>

<template>
  <div class="fixed inset-0 z-[60] grid place-items-center bg-[#102319]/35 p-4 backdrop-blur-sm" @click.self="emit('close')">
    <div class="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl md:p-8">
      <div class="flex items-start justify-between">
        <div><p class="mb-1 text-xs font-bold uppercase tracking-[.16em] text-forest">{{ editing ? 'Edit client' : 'New client' }}</p><h2 class="font-display text-2xl font-extrabold">{{ editing ? 'Edit client details' : 'Add a client' }}</h2><p class="mt-1 text-sm text-[#84938b]">Save their billing address once and reuse it on invoices.</p></div>
        <button @click="emit('close')" class="rounded-lg p-2 text-[#84938b] hover:bg-[#f1f5f2]" aria-label="Close client form"><X :size="18" /></button>
      </div>
      <form @submit.prevent="emit('submit')" class="mt-7 space-y-4">
        <label class="block"><span class="mb-1.5 block text-sm font-bold">Client name</span><input v-model="form.name" required placeholder="e.g. Northstar Studio" class="w-full rounded-xl border border-[#dce6df] px-3 py-3 text-sm outline-none focus:border-forest" /></label>
        <label class="block"><span class="mb-1.5 block text-sm font-bold">Billing address / location</span><input v-model="form.address" required placeholder="e.g. Texas, USA" class="w-full rounded-xl border border-[#dce6df] px-3 py-3 text-sm outline-none focus:border-forest" /></label>
        <label class="block"><span class="mb-1.5 block text-sm font-bold">Company <span class="font-normal text-[#9ba7a0]">(optional)</span></span><input v-model="form.company" placeholder="e.g. Northstar LLC" class="w-full rounded-xl border border-[#dce6df] px-3 py-3 text-sm outline-none focus:border-forest" /></label>
        <div class="grid gap-4 sm:grid-cols-2"><label class="block"><span class="mb-1.5 block text-sm font-bold">Email <span class="font-normal text-[#9ba7a0]">(optional)</span></span><input v-model="form.email" type="email" placeholder="hello@client.com" class="w-full rounded-xl border border-[#dce6df] px-3 py-3 text-sm outline-none focus:border-forest" /></label><label class="block"><span class="mb-1.5 block text-sm font-bold">Phone <span class="font-normal text-[#9ba7a0]">(optional)</span></span><input v-model="form.phone" type="tel" placeholder="+1 555 0100" class="w-full rounded-xl border border-[#dce6df] px-3 py-3 text-sm outline-none focus:border-forest" /></label></div>
        <div class="flex flex-wrap justify-end gap-3 border-t border-[#edf1ee] pt-5"><button v-if="editing" type="button" @click="emit('delete')" class="mr-auto rounded-xl px-4 py-2.5 text-sm font-bold text-[#ad5947] hover:bg-[#fff3f0]">Delete client</button><button type="button" @click="emit('close')" class="rounded-xl px-4 py-2.5 text-sm font-bold text-[#6c7b72] hover:bg-[#f4f7f4]">Cancel</button><button type="submit" class="rounded-xl bg-forest px-5 py-2.5 text-sm font-bold text-white hover:bg-[#163b2d]">{{ editing ? 'Save changes' : 'Save client' }}</button></div>
      </form>
    </div>
  </div>
</template>
