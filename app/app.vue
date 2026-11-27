<script setup lang="ts">
import { Toaster } from 'vue-sonner'
import 'vue-sonner/style.css'
</script>

<template>
  <NuxtLayout>
    <NuxtPage />
  </NuxtLayout>

  <ClientOnly>
    <Toaster
      position="bottom-right"
      :offset="16"
      :toast-options="{ class: 'font-sans text-[12px]' }"
    />
  </ClientOnly>
</template>
