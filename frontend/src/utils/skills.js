// Purpose: Skills in every language. Known ones are saved in English and shown in the
// reader's language. Others stay as the worker wrote them.
import i18n from '../i18n'
import { SKILL_LIST } from './constants'
import { plain } from './search'

export const skillLabel = (skill) => (SKILL_LIST.includes(skill) ? i18n.t(`skills.${skill}`) : skill)

/** What to save for the typed words. */
export const skillValue = (words) => {
  const wanted = plain(words)
  return SKILL_LIST.find((skill) => plain(skillLabel(skill)) === wanted || plain(skill) === wanted) || words.trim()
}

export const findSkills = (typed) => {
  const wanted = plain(typed)
  return wanted ? SKILL_LIST.filter((skill) => plain(skillLabel(skill)).includes(wanted) || plain(skill).includes(wanted)) : []
}
