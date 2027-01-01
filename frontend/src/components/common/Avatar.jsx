// Purpose: The photo of a person, or the first letter of their name.
const Avatar = ({ person, className = 'h-14 w-14 text-xl' }) =>
  person?.profilePhoto ? (
    <img src={person.profilePhoto} alt="" className={`${className} flex-shrink-0 rounded-2xl object-cover`} />
  ) : (
    <span aria-hidden="true" className={`${className} flex flex-shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#a8601f] to-[#8a4b16] font-bold text-white`}>
      {(person?.name || '?').charAt(0).toUpperCase()}
    </span>
  )

export default Avatar
