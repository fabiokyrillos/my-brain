import type { Metadata } from "next";
import { AddRow } from "@/components/add-row";
import { BackLink } from "@/components/back-link";
import { Block, Empty, Row, Rows } from "@/components/block";
import { DeleteForm } from "@/components/delete-form";
import { Fold } from "@/components/disclosure";
import { Field, inputClass, lineClass, pairClass } from "@/components/fields";
import { NoticeForm } from "@/components/notice-form";
import { Page, PageHead } from "@/components/page";
import { SubmitButton } from "@/components/submit-button";
import { type Category, categoriesOf, readCategories, subcategoryCounts } from "@/lib/finance";
import { requireSession } from "@/lib/session";
import { SUBCATEGORY_LENGTH, type Subcategory, isPoints, usedWords } from "@/lib/subcategories";
import { MONEY_KINDS, MONEY_KIND_KEYS } from "@/lib/vocab";
import { deleteSubcategory, newSubcategory, renameSubcategory } from "../../financas/subcategory-actions";

export const metadata: Metadata = { title: "Subcategorias · My Brain" };

/** How many of a category are shown before the rest folds. */
const FEW = 10;

/** What each category may be spent on: its subcategories, to rename, delete and add; and, at the foot, a category that has none yet. */
export default async function SubcategoriesPage() {
  const { supabase: db } = await requireSession();
  const categories = await readCategories(db);
  const some = MONEY_KIND_KEYS.flatMap((k) => categoriesOf(categories, k, () => true)).filter((c) => c.subcategories.length > 0);
  const counts = await Promise.all(some.map((c) => subcategoryCounts(db, c)));
  const none = categories.filter((c) => c.subcategories.length === 0);

  return (
    <Page>
      <PageHead title="Subcategorias" back={<BackLink href="/mais">Conta e mais</BackLink>} />
      {some.length > 0 ? (
        <div className="grid grid-cols-1 items-start gap-6 wide:grid-cols-2">
          {some.map((c, i) => (
            <CategoryBlock key={c.id} category={c} counts={counts[i]} />
          ))}
        </div>
      ) : (
        <Empty>Nenhuma categoria tem subcategorias ainda. Comece uma aqui embaixo.</Empty>
      )}
      {none.some((c) => c.is_active) ? (
        <Block title="Outra categoria">
          <NoticeForm action={newSubcategory} submit={<SubmitButton className="self-end">Criar</SubmitButton>}>
            <div className={pairClass}>
              <Field label="Categoria">
                <select name="category_id" required defaultValue="" className={lineClass}>
                  <option value="">Escolha</option>
                  {MONEY_KIND_KEYS.map((k) => (
                    <optgroup key={k} label={`${MONEY_KINDS[k]}s`}>
                      {categoriesOf(none, k).map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </Field>
              <Field label="Primeira subcategoria">
                <input name="name" required maxLength={SUBCATEGORY_LENGTH} autoComplete="off" className={inputClass} />
              </Field>
            </div>
          </NoticeForm>
        </Block>
      ) : null}
    </Page>
  );
}

function CategoryBlock({ category: c, counts }: { category: Category; counts: Map<string, number> }) {
  const row = (s: Subcategory) => <SubcategoryRow key={s.id} subcategory={s} count={counts.get(s.name) ?? 0} byHand={c.kind === "expense" && isPoints(s.name)} />;
  return (
    // An expense and an income may have the same name.
    <Block title={c.name} count={c.kind === "income" ? MONEY_KINDS.income : undefined}>
      <Rows>{c.subcategories.slice(0, FEW).map(row)}</Rows>
      {c.subcategories.length > FEW ? (
        <Fold list rest label={`Ver as ${c.subcategories.length} subcategorias`}>
          <Rows>{c.subcategories.slice(FEW).map(row)}</Rows>
        </Fold>
      ) : null}
      <AddRow action={newSubcategory} label={`Adicionar a subcategoria em ${c.name}`}>
        <input type="hidden" name="category_id" value={c.id} />
        <input name="name" required maxLength={SUBCATEGORY_LENGTH} autoComplete="off" placeholder="Nova" aria-label={`Nova subcategoria em ${c.name}`} className={inputClass} />
      </AddRow>
    </Block>
  );
}

/** `byHand`: its purchases are of a trip only when a person says so. */
function SubcategoryRow({ subcategory: s, count, byHand }: { subcategory: Subcategory; count: number; byHand: boolean }) {
  return (
    <Row
      title={s.name}
      meta={usedWords(count)}
      opens={{
        look: "edit",
        label: `Editar: ${s.name}`,
        form: (
          <div className="flex flex-col gap-4">
            <NoticeForm key={s.name} action={renameSubcategory} submit={<SubmitButton className="self-end">Salvar</SubmitButton>}>
              <input type="hidden" name="id" value={s.id} />
              <Field label="Nome">
                <input name="name" defaultValue={s.name} required maxLength={SUBCATEGORY_LENGTH} autoComplete="off" className={inputClass} />
              </Field>
            </NoticeForm>
            <DeleteForm action={deleteSubcategory} id={s.id} also="Os lançamentos ficam, sem subcategoria." />
          </div>
        ),
      }}
    >
      {byHand ? <span className="text-meta text-muted">Compras com esta subcategoria só entram em uma viagem quando adicionadas à mão.</span> : null}
    </Row>
  );
}
