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
        <button v-if="options.action" type="button" class="btn lined" :autofocus="!options.prompt"
          @click="finish(false)">{{ options.cancel || 'Cancel' }}</button>
        <button type="submit" class="btn primary" :class="{ destructive: options.danger }"
          :disabled="options.prompt && !name.trim()">{{ options.action || 'OK' }}</button>
      </div>
    </form>
  </dialog>
</template>

<style scoped>
dialog{margin:auto;width:min(400px,calc(100% - 32px));max-height:90dvh;padding:24px 20px 20px;background:white;color:var(--ink);border:0;border-radius:3px;overflow-wrap:anywhere}
form{display:block}
dialog::backdrop{background:#13222eb3}
.symbol{color:var(--tape);margin-bottom:10px}
.symbol svg{width:32px;height:32px}
.warning{color:var(--red)}
p{margin-top:6px}
label{margin-top:18px}
.buttons{display:flex;gap:10px;margin-top:24px;flex-wrap:wrap}
.buttons button{flex:1 1 130px;width:auto}
.btn.destructive{background:var(--red)}
button:disabled{opacity:.5;cursor:default}
</style>
