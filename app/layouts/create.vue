<template>
  <div class="flex min-h-dvh flex-col bg-background">
    <header class="sticky top-0 z-20 flex h-[60px] shrink-0 items-center justify-between bg-background px-6 lg:px-8">
      <BrandMark />
      <span class="text-[13px] text-muted-foreground">How it works</span>
    </header>

    <main class="mx-auto w-full max-w-[800px] flex-1 px-6 pb-10 pt-11">
      <slot />
    </main>

    <footer class="sticky bottom-0 z-20 flex h-12 shrink-0 items-center justify-between gap-4 border-t border-border bg-background px-6 lg:px-8">
      <span class="font-mono text-[9px] tracking-[0.8px] text-faint">
        NO ACCOUNT · NO STORAGE · ROOMS EXPIRE IN 24 HOURS
      </span>
      <span class="font-mono text-[9px] text-faint">terrmin v2.4</span>
    </footer>
  </div>
</template>
