<script setup>
import { computed, ref, watch } from 'vue'
import { SLOTS as SLOT_KEYS } from '@/utils/outfit-board'
import { SLOTS } from '@/constants'
import CardDeck from '@/components/CardDeck.vue'
import OutfitStage from '@/components/OutfitStage.vue'
import OutfitDeckOverlay from '@/components/OutfitDeckOverlay.vue'

const props = defineProps({
  board: { type: Object, required: true },
  name: { type: String, default: '我的搭配' },
})
const emit = defineEmits([
  'move',
  'remove',
  'update-layout',
  'reset-layout',
  'reset-all-layout',
])

const showAll = ref(false)
const selectedId = ref(null)

const itemIds = computed(() =>
  SLOT_KEYS.flatMap((key) => (props.board?.[key] || []).map((g) => g.id)),
)
watch(itemIds, (ids) => {
  if (selectedId.value !== null && !ids.includes(selectedId.value)) selectedId.value = null
})

const slotLabel = (key) => SLOTS.find((s) => s.value === key)?.label || ''

function onMove(slot, from, to) {
  emit('move', slot, from, to)
}

function onRemove(slot, garmentId) {
  emit('remove', slot, garmentId)
}

function onUpdateLayout(slot, garmentId, layout) {
  emit('update-layout', slot, garmentId, layout)
}

function onResetLayout(slot, garmentId) {
  emit('reset-layout', slot, garmentId)
}
</script>

<template>
  <div class="board">
    <OutfitStage
      :board="board"
      :name="name"
      :selected-id="selectedId"
      @update:selected-id="selectedId = $event"
      @move="onMove"
      @remove="onRemove"
      @update-layout="onUpdateLayout"
      @reset-layout="onResetLayout"
      @reset-all-layout="emit('reset-all-layout')"
      @expand-all="showAll = true"
    />

    <div class="decks">
      <CardDeck
        v-for="key in SLOT_KEYS"
        :key="key"
        :slot-key="key"
        :slot-label="slotLabel(key)"
        :items="board[key]"
        :selected-id="selectedId"
        @select="selectedId = $event"
        @move="(from, to) => onMove(key, from, to)"
        @remove="(id) => onRemove(key, id)"
      />
    </div>

    <OutfitDeckOverlay :open="showAll" :board="board" @close="showAll = false" />
  </div>
</template>

<style scoped>
.board {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.decks {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

@media (max-width: 700px) {
  .decks {
    grid-template-columns: 1fr;
  }
}
</style>
