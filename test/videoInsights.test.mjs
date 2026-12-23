import assert from 'node:assert/strict';
import test from 'node:test';
import { sortVideoCampaigns, videoInsights } from '../src/components/AdminDashboard/videoInsights.mjs';

const sample = Object.freeze({
  submitted: 100, pending: 25, approved: 60, rejected: 15, reduced: 12,
  views: 220_000, approvedViews: 120_000, accruedKopecks: 6_000,
});

test('ожидающие не входят в проверенные, а снижение уже включено в одобрение', () => {
  const result = videoInsights(sample);
  assert.equal(result.completeBreakdown, true);
  assert.equal(result.reviewed, 75);
  assert.equal(result.reviewedShare, 75);
  assert.equal(result.approvedShare, 60);
  assert.equal(result.rejectedShare, 15);
  assert.equal(result.pendingShare, 25);
  assert.equal(result.approvalRate, 80);
  assert.equal(result.rejectionRate, 20);
  assert.equal(result.reducedShare, 20);
});

test('цена и просмотры на ролик относятся только к одобренным, деньги остаются в центах', () => {
  const result = videoInsights(sample);
  assert.equal(result.viewsPerApproved, 2_000);
  assert.equal(result.centsPerThousand, 50);
  assert.equal(videoInsights({ ...sample, accruedKopecks: 30 }).centsPerThousand, 0.25);
});

test('без решений доли от проверенных и средние не определены, доля от всех известна', () => {
  const result = videoInsights({
    submitted: 5, pending: 5, approved: 0, rejected: 0, reduced: 0,
    views: 12, approvedViews: 0, accruedKopecks: 0,
  });
  assert.equal(result.reviewed, 0);
  assert.equal(result.reviewedShare, 0);
  assert.equal(result.approvedShare, 0);
  assert.equal(result.pendingShare, 100);
  for (const key of ['approvalRate', 'rejectionRate', 'reducedShare', 'viewsPerApproved', 'centsPerThousand']) {
    assert.equal(result[key], null, key);
  }
});

test('пустой период не создаёт нулевых долей и полосы из неизвестных данных', () => {
  const empty = videoInsights({ submitted: 0, pending: 0, rejected: 0, approved: 0, reduced: 0 });
  assert.equal(empty.reviewedShare, null);
  assert.equal(empty.completeBreakdown, false);
  assert.equal(videoInsights({ ...sample, submitted: 101 }).completeBreakdown, false);
  assert.equal(videoInsights({ ...sample, reduced: 61 }).reducedShare, null);
});

test('отсутствие одного поля не обнуляет показатели и не скрывает независимые метрики', () => {
  const result = videoInsights({ ...sample, rejected: null, approvedViews: undefined });
  assert.equal(result.reviewed, null);
  assert.equal(result.approvalRate, null);
  assert.equal(result.completeBreakdown, false);
  assert.equal(result.approvedShare, 60);
  assert.equal(result.centsPerThousand, null);
  assert.equal(result.viewsPerApproved, null);
  assert.equal(videoInsights({ ...sample, accruedKopecks: null }).centsPerThousand, null);
  assert.equal(videoInsights().reviewed, null);
});

test('нулевое начисление отличается от отсутствия просмотров', () => {
  assert.equal(videoInsights({ ...sample, accruedKopecks: 0 }).centsPerThousand, 0);
  const noViews = videoInsights({ ...sample, approvedViews: 0, accruedKopecks: 0 });
  assert.equal(noViews.viewsPerApproved, 0);
  assert.equal(noViews.centsPerThousand, null);
});

test('сравнение цен учитывает доли цента, ставит неизвестные в конец и сохраняет исходный порядок для JSON', () => {
  const rows = Object.freeze([
    { title: 'А', metrics: { ...sample, approvedViews: 0 } },
    { title: 'Б', metrics: { ...sample, accruedKopecks: 36 } },
    { title: 'В', metrics: { ...sample, accruedKopecks: 30 } },
    { title: 'Г', metrics: { ...sample, accruedKopecks: 0 } },
  ]);
  const sorted = sortVideoCampaigns(rows, 'centsPerThousand');
  assert.deepEqual(sorted.map(({ title }) => title), ['Г', 'В', 'Б', 'А']);
  assert.equal(rows[0].title, 'А');
  assert.ok(rows.every((row) => !('insights' in row)));
});

test('разные сортировки сравнивают объём, долю решений или просмотры на ролик независимо', () => {
  const rows = [
    { title: 'А', metrics: { ...sample, approvedViews: 180_000 } },
    { title: 'Б', metrics: { submitted: 2, approved: 1, rejected: 0, pending: 1, approvedViews: 5 } },
    { title: 'В', metrics: { ...sample, submitted: 120, approvedViews: 80_000, rejected: 35 } },
    { title: 'Г', metrics: { submitted: 1, approved: 0, rejected: 0, pending: 1, approvedViews: 0 } },
  ];
  const titles = (key) => sortVideoCampaigns(rows, key).map((row) => row.title);
  assert.deepEqual(titles('submitted'), ['В', 'А', 'Б', 'Г']);
  assert.deepEqual(titles('viewsPerApproved'), ['А', 'В', 'Б', 'Г']);
  assert.deepEqual(titles('approvalRate'), ['Б', 'А', 'В', 'Г']);
});
