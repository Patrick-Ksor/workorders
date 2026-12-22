<script setup>
import { ref, nextTick } from 'vue'
import { TriangleAlert, UserPlus, CircleAlert } from 'lucide-vue-next'

const panel = ref(null)
const options = ref({})
const name = ref('')
const queue = []
let resolveCurrent

function open(config) {
  return new Promise(resolve => {
    queue.push({ config, resolve })
    if (!resolveCurrent) showNext()
  })
}

async function showNext() {
  const request = queue.shift()
  if (!request) return
  resolveCurrent = request.resolve
  options.value = request.config
  name.value = ''
  await nextTick()
  panel.value.showModal()
}

function finish(accepted) {
  panel.value.close()
  resolveCurrent(accepted && options.value.prompt ? name.value.trim() : accepted)
  options.value = {}
  resolveCurrent = null
  showNext()
}

defineExpose({ open })
</script>

<template>
  <dialog ref="panel" aria-labelledby="popup-title" :aria-describedby="options.message ? 'popup-message' : undefined"
    @cancel.prevent="finish(false)">
    <form v-if="options.title" @submit.prevent="finish(true)">
      <div class="symbol" :class="{ warning: options.danger }">
        <UserPlus v-if="options.prompt" />
        <TriangleAlert v-else-if="options.danger" />
        <CircleAlert v-else />
      </div>
      <h2 id="popup-title">{{ options.title }}</h2>
      <p v-if="options.message" id="popup-message">{{ options.message }}</p>
      <label v-if="options.prompt">Crew member name
        <input v-model="name" autofocus maxlength="50" placeholder="Enter a name" />
      </label>
      <div class="buttons">
        <button v-if="options.action" type="button" class="outlineBtn" :autofocus="!options.prompt"
          @click="finish(false)">{{ options.cancel || 'Cancel' }}</button>
        <button type="submit" class="primary" :class="{ destructive: options.danger }"
          :disabled="options.prompt && !name.trim()">{{ options.action || 'OK' }}</button>
      </div>
    </form>
  </dialog>
</template>

<style scoped>
dialog{margin:auto;width:min(400px,calc(100% - 32px));max-height:90dvh;padding:22px;background:white;color:#1f2937;border:0;border-radius:18px;box-shadow:0 20px 60px #10264838;overflow-wrap:anywhere}
dialog::backdrop{background:#10243d80;backdrop-filter:blur(3px)}
.symbol{display:grid;place-items:center;width:44px;height:44px;border-radius:14px;color:var(--blue);background:#edf4ff;margin-bottom:14px}
.warning{color:#be2733;background:#fff0ef}
label{margin-top:14px}
.buttons{display:flex;gap:10px;margin-top:22px;flex-wrap:wrap}
.buttons button{flex:1 1 110px;padding:10px 6px}
.destructive{background:#c32632;color:white}
button:disabled{opacity:.5;cursor:default}
</style>
