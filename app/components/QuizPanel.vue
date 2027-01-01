<script setup lang="ts">
interface QuizQuestion {
  question: string;
  options: string[];
  correct: number;
  explanation?: string;
  stage?: string;
}
const props = defineProps<{ questions: QuizQuestion[]; note?: string }>();

const letters = 'ABCDEFGH';
const answers = ref<(number | null)[]>([]);
const reveal = ref(false);

function reset() {
  answers.value = props.questions.map(() => null);
  reveal.value = false;
}
reset();
watch(() => props.questions, reset);

function choose(qi: number, oi: number) {
  if (answers.value[qi] !== null) return;
  answers.value[qi] = oi;
}

const score = computed(() =>
  props.questions.reduce((sum, q, i) => sum + (answers.value[i] === q.correct ? 1 : 0), 0)
);
const allAnswered = computed(() => answers.value.length > 0 && answers.value.every((a) => a !== null));

function stageLabel(stage?: string) {
  if (stage === 'pre') return 'Khởi động';
  if (stage === 'post') return 'Ôn tập';
  return stage || '';
}
function optionClass(q: QuizQuestion, qi: number, oi: number) {
  const chosen = answers.value[qi];
  if (chosen === null) return '';
  return {
    'is-correct': oi === q.correct,
    'is-wrong': oi === chosen && oi !== q.correct,
  };
}
</script>

<template>
  <section v-if="questions.length" class="quiz-card" id="quiz" aria-labelledby="quiz-title">
    <header class="quiz-head">
      <div>
        <h2 id="quiz-title">Tự kiểm tra</h2>
        <p>{{ note || 'Câu hỏi ôn tập cuối bài.' }} Chỉ để ôn bài — không lưu điểm, không tính vào tiến độ.</p>
      </div>
    </header>
    <div class="quiz-body">
      <article v-for="(q, qi) in questions" :key="qi" class="quiz-q">
        <div class="quiz-q-head">
          <span class="quiz-num">Câu {{ qi + 1 }} / {{ questions.length }}</span>
          <span v-if="stageLabel(q.stage)" class="quiz-stage">{{ stageLabel(q.stage) }}</span>
        </div>
        <p class="quiz-text">{{ q.question }}</p>
        <div class="quiz-options" role="group" :aria-label="`Đáp án câu ${qi + 1}`">
          <button
            v-for="(opt, oi) in q.options"
            :key="oi"
            type="button"
            class="quiz-opt"
            :class="optionClass(q, qi, oi)"
            :disabled="answers[qi] !== null"
            @click="choose(qi, oi)"
          >
            <span class="opt-key">{{ letters[oi] || oi + 1 }}</span>
            <span>{{ opt }}</span>
          </button>
        </div>
        <div
          v-if="answers[qi] !== null"
          class="quiz-explain"
          :class="answers[qi] === q.correct ? 'is-correct' : 'is-wrong'"
        >
          <strong>
            {{ answers[qi] === q.correct ? 'Chính xác.' : `Chưa đúng — đáp án đúng là ${letters[q.correct] || q.correct + 1}.` }}
          </strong>
          {{ q.explanation || '' }}
        </div>
      </article>

      <div v-if="allAnswered" class="quiz-result">
        <div>
          <strong>Bạn đúng {{ score }}/{{ questions.length }} câu.</strong>
          <span>Bài tự kiểm tra không được tính điểm — bạn có thể làm lại bất cứ lúc nào.</span>
        </div>
        <button type="button" class="btn btn--ghost btn--sm" @click="reset">
          Làm lại
          <UiIcon name="rotate-ccw" :size="14" />
        </button>
      </div>
    </div>
  </section>
</template>
