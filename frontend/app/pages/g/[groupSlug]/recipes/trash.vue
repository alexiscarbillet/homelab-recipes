<template>
  <v-container class="py-6">
    <v-btn
      :to="`/g/${groupSlug}`"
      variant="text"
      class="mb-4"
    >
      {{ $t("general.back") }}
    </v-btn>

    <h1 class="text-h4 mb-6">
      {{ $t("recipe.trash-title") }}
    </h1>

    <v-progress-linear
      v-if="loading"
      indeterminate
      class="mb-4"
    />

    <v-alert
      v-else-if="recipes.length === 0"
      type="info"
      variant="tonal"
    >
      {{ $t("recipe.empty-trash") }}
    </v-alert>

    <v-list v-else lines="two">
      <v-list-item
        v-for="recipe in recipes"
        :key="recipe.id"
        :title="recipe.name"
      >
        <template #append>
          <v-btn
            color="primary"
            :loading="restoringSlug === recipe.slug"
            :disabled="restoringSlug !== null"
            @click="restoreRecipe(recipe.slug)"
          >
            {{ $t("recipe.restore-recipe") }}
          </v-btn>
        </template>
      </v-list-item>
    </v-list>

    <div
      v-if="totalPages > 1"
      class="d-flex justify-center align-center ga-4 mt-4"
    >
      <v-btn
        variant="text"
        :disabled="page <= 1 || loading"
        @click="changePage(page - 1)"
      >
        {{ $t("recipe.previous-page") }}
      </v-btn>
      <span>{{ page }} / {{ totalPages }}</span>
      <v-btn
        variant="text"
        :disabled="page >= totalPages || loading"
        @click="changePage(page + 1)"
      >
        {{ $t("recipe.next-page") }}
      </v-btn>
    </div>
  </v-container>
</template>

<script setup lang="ts">
import { useUserApi } from "~/composables/api";
import { alert } from "~/composables/use-toast";
import type { RecipeSummary } from "~/lib/api/types/recipe";

const route = useRoute();
const api = useUserApi();
const i18n = useI18n();

const groupSlug = computed(() => route.params.groupSlug as string);
const recipes = ref<RecipeSummary[]>([]);
const page = ref(1);
const totalPages = ref(0);
const loading = ref(false);
const restoringSlug = ref<string | null>(null);

async function loadTrash() {
  loading.value = true;
  try {
    const { data, error } = await api.recipes.getTrash(page.value);

    if (error || !data) {
      recipes.value = [];
      totalPages.value = 0;
      alert.error(i18n.t("events.something-went-wrong"));
      return;
    }

    recipes.value = data.items;
    totalPages.value = data.totalPages;
  }
  finally {
    loading.value = false;
  }
}

async function changePage(nextPage: number) {
  page.value = nextPage;
  await loadTrash();
}

async function restoreRecipe(slug: string) {
  restoringSlug.value = slug;
  try {
    const { data, error } = await api.recipes.restore(slug);

    if (error || !data) {
      alert.error(i18n.t("events.something-went-wrong"));
      return;
    }

    alert.success(i18n.t("recipe.recipe-restored"));
    await loadTrash();
  }
  finally {
    restoringSlug.value = null;
  }
}

watch(groupSlug, () => {
  page.value = 1;
  void loadTrash();
}, { immediate: true });
</script>
