import { readdirSync, readFileSync } from 'fs';
import Handlebars from 'handlebars';
import { join } from 'path';

import { AVATAR_COLORS, EMAIL_PARTIALS_DIR, EMAIL_TEMPLATE_DIR, EMAIL_TEXT_SUFFIX } from './email.constants';
import { EmailAvatar, RenderedEmail } from './email.types';

/**
 * Renders `templates/<name>.hbs` (HTML) and `templates/<name>.txt.hbs` (plain text) with the same context. Templates
 * use every partial in `templates/partials` (`layout`, `avatar`) by file name. Strict mode: a missing field
 * throws instead of rendering an empty string, so pass `null` for optional fields.
 */
export class EmailRenderer {
  private readonly handlebars = Handlebars.create();
  private readonly cache = new Map<string, Handlebars.TemplateDelegate>();

  constructor(private readonly dir = EMAIL_TEMPLATE_DIR) {
    const partials = join(dir, EMAIL_PARTIALS_DIR);
    for (const file of readdirSync(partials).filter((name) => name.endsWith('.hbs'))) {
      this.handlebars.registerPartial(file.replace(/\.hbs$/, ''), readFileSync(join(partials, file), 'utf-8'));
    }
  }

  render(name: string, context: object): RenderedEmail {
    return {
      html: this.compile(name, false)(context),
      text: this.compile(`${name}${EMAIL_TEXT_SUFFIX}`, true)(context).trim(),
    };
  }

  private compile(name: string, plain: boolean) {
    let template = this.cache.get(name);
    if (!template) {
      const source = readFileSync(join(this.dir, `${name}.hbs`), 'utf-8');
      template = this.handlebars.compile(source, { strict: true, noEscape: plain });
      this.cache.set(name, template);
    }
    return template;
  }
}

/** Initials of a name: "Linh Tran" → "LT", "linh" → "L". */
export const initialsOf = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('') || '?';

/** Same person, same colour: the colour comes from their id. */
export const avatarColor = (id: string) => {
  let sum = 0;
  for (const char of id) sum = (sum + char.charCodeAt(0)) % AVATAR_COLORS.length;
  return AVATAR_COLORS[sum];
};

export const emailAvatar = (person: { id: string; name: string; avatarUrl: string | null }): EmailAvatar => ({
  url: person.avatarUrl?.trim() ? person.avatarUrl : null,
  initials: initialsOf(person.name),
  color: avatarColor(person.id),
});
