import {expect, test} from '@playwright/test';

test('the full public workspace opens and displays personal records without credentials', async ({page}) => {
  await page.route('**/feeds/workspace.json', route => route.fulfill({
    json: {schemaVersion: 1, workspace: {
      jobs: [{id:'example', company:'예시 회사', title:'AI 엔지니어', url:'https://example.com/job', availability:'모집중'}],
      user: {jobs:{example:{status:'지원완료',applicationStage:'서류 검토',notes:'공개 메모 예시',evaluation:'공개 평가 예시'}},
        profile:{name:'예시 사용자',summary:'공개 프로필 예시'},tasks:[{id:'task',kind:'learning',title:'공개 학습 예시',done:false}],settings:{}},
      rankings:{}, scans:[], exclusions:[],
    }},
  }));
  await page.goto('/career-radar-web/');
  await expect(page.getByRole('heading', {name:'대시보드'})).toBeVisible();
  await page.getByRole('button', {name:'진행 중'}).click();
  await page.getByRole('button', {name:'AI 엔지니어'}).click();
  const detail = page.getByRole('dialog', {name:'공고 상세'});
  await expect(detail.getByText('공개 메모 예시')).toBeVisible();
  await expect(detail.getByText('공개 평가 예시')).toBeVisible();
  await expect(detail.getByRole('button', {name:'정보 · 전형 수정'})).toHaveCount(0);
  await detail.getByRole('button', {name:'닫기'}).click();
  await page.getByRole('button', {name:'내 경험·설정'}).click();
  await expect(page.getByLabel('경험 요약')).toHaveValue('공개 프로필 예시');
  await expect(page.getByLabel('경험 요약')).toHaveAttribute('readonly','');
  await page.getByRole('button', {name:'계획·학습'}).click();
  await expect(page.getByRole('checkbox', {name:'공개 학습 예시'})).toBeDisabled();
});
