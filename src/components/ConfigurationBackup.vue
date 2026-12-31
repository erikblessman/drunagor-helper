<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { useToast } from "vue-toastification";
import { confirmDialog } from "@/composables/useConfirmDialog";
import { createBackup, downloadBackup, parseBackup, restoreBackup, type Backup } from "@/service/Backup";

const toast = useToast();
const { t, locale } = useI18n();
const fileInput = ref<HTMLInputElement | null>(null);

function formatDate(date: string): string {
  return new Date(date).toLocaleString(locale.value.replace("_", "-"));
}

async function restore(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;

  let backup: Backup;
  try {
    backup = parseBackup(await file.text());
  } catch (e) {
    toast.error(t("backup.error.invalid"));
    return;
  } finally {
    // Otherwise picking the same file again doesn't trigger a change event.
    input.value = "";
  }

  const confirmed = await confirmDialog({
    title: t("backup.restore"),
    message: t("backup.restore-confirm", { date: formatDate(backup.createdAt) }),
    confirmText: t("backup.restore-confirm-button"),
    cancelText: t("label.cancel"),
    danger: true,
  });
  if (!confirmed) return;

  try {
    restoreBackup(backup);
  } catch (e) {
    toast.error(t("backup.error.restore-failed"));
    return;
  }
  // Reload so every store picks up the restored data.
  window.location.reload();
}
</script>

<template>
  <div id="configuration-backup" class="grid gap-4 bg-neutral p-4 drop-shadow-lg rounded-lg w-full">
    <p>{{ t("backup.description") }}</p>
    <div class="flex flex-wrap gap-4">
      <button
        id="backup-export"
        class="px-3 py-3 bg-emerald-500 text-gray-200 uppercase font-semibold text-sm rounded-lg"
        @click="downloadBackup(createBackup())"
      >
        {{ t("backup.export") }}
      </button>
      <button
        id="backup-restore"
        class="px-3 py-3 bg-base-100 text-gray-200 uppercase font-semibold text-sm rounded-lg"
        @click="fileInput?.click()"
      >
        {{ t("backup.restore") }}
      </button>
      <input
        ref="fileInput"
        id="backup-file"
        type="file"
        accept=".json,application/json"
        class="hidden"
        @change="restore"
      />
    </div>
  </div>
</template>
