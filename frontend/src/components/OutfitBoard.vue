<script setup>
import { ref } from 'vue'
import { SLOTS as SLOT_KEYS } from '@/utils/outfit-board'
import { SLOTS } from '@/constants'
import CardDeck from '@/components/CardDeck.vue'
import LookPreviewCard from '@/components/LookPreviewCard.vue'
import OutfitDeckOverlay from '@/components/OutfitDeckOverlay.vue'

defineProps({
  board: { type: Object, required: true },
  name: { type: String, default: '我的搭配' },
})
const emit = defineEmits(['move', 'remove'])

const showAll = ref(false)

const slotLabel = (key) => SLOTS.find((s) => s.value === key)?.label || ''

function onMove(slot, from, to) {
  emit('move', slot, from, to)
}

function onRemove(slot, garmentId) {
  emit('remove', slot, garmentId)
}
</script>

<template>
  <div class="board">
    <LookPreviewCard :board="board" :name="name" @expand-all="showAll = true" />

    <div class="decks">
      <CardDeck
        v-for="key in SLOT_KEYS"
        :key="key"
        :slot-key="key"
        :slot-label="slotLabel(key)"
        :items="board[key]"
        @move="(from, to) => onMove(key, from, to)"
        @remove="(id) => onRemove(key, id)"
      />
    </div>

    <OutfitDeckOverlay :open="showAll" :board="board" @close="showAll = false" />
  </div>
</template>

<style scoped>
.board { display: flex; flex-direction: column; }
.decks {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}
@media (max-width: 700px) {
  .decks { grid-template-columns: 1fr; }
}
</style>