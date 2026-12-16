import {expect, test} from '@playwright/test';

test('public jobs can be searched and filtered without a token', async ({page}) => {
  await page.route('**/feeds/jobs.json', route => route.fulfill({
    json: {
      schemaVersion: 1,
      jobs: [
        {company: '예시 회사', title: 'AI 엔지니어', url: 'https://example.com/ai',
          deadline: '상시', availability: '모집중', applicationStatus: '서류 검토'},
        {company: '다른 회사', title: '백엔드 개발자', url: 'https://example.com/backend',
          deadline: null, availability: '마감', applicationStatus: '미지원'},
      ],
    },
  }));
  await page.goto('/career-radar-web/');
  await expect(page.getByRole('heading', {name: '대시보드'})).toBeVisible();
  await page.getByRole('button', {name: '진행 중'}).click();
  await expect(page.getByRole('link', {name: 'AI 엔지니어'})).toBeVisible();
  await expect(page.getByRole('link', {name: '백엔드 개발자'})).toHaveCount(0);
  await page.getByRole('button', {name: '채용공고'}).click();
  const section = page.getByRole('region', {name: '채용공고와 지원 상태'});
  await expect(section.getByRole('link', {name: 'AI 엔지니어'})).toHaveAttribute('href', 'https://example.com/ai');
  await expect(section.getByText('서류 검토', {exact: true}).last()).toBeVisible();
  await section.getByLabel('마감 공고 숨기기').check();
  await expect(section.getByRole('link', {name: '백엔드 개발자'})).toHaveCount(0);
  await section.getByLabel('공고 검색').fill('없는 공고');
  await expect(section.getByText('0건')).toBeVisible();
  await section.getByLabel('공고 검색').clear();
  await section.getByLabel('지원 상태').selectOption('미지원');
  await expect(section.getByText('0건')).toBeVisible();
});
