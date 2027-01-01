// Purpose: Every icon of the website, in one place. All come from one family, Font Awesome 6
// (react-icons/fa6), so they look the same on every phone. Emoji do not.
//
// Icons are named after what they mean, not what they show. To change how "delete" looks
// everywhere, change it here. Pages never import from react-icons themselves.
// Size and colour come from className: <DeleteIcon className="w-5 h-5 text-red-600" />

import { createElement } from 'react'
import {
  FaAlignLeft, FaArrowDown, FaArrowLeft, FaArrowRight, FaBaby, FaBan, FaBell, FaBlender,
  FaBolt, FaBriefcase, FaBroom, FaCalendarDays, FaCamera, FaCar, FaCheck, FaCheckDouble,
  FaChevronDown, FaChevronRight, FaCircleCheck, FaCircleExclamation, FaCircleNotch,
  FaCirclePause, FaCirclePlay, FaCircleXmark, FaCity, FaClipboardList, FaClock,
  FaCloudArrowUp, FaCommentDots, FaCow, FaDolly, FaDroplet, FaEnvelope, FaEye, FaEyeSlash,
  FaFaucetDrip, FaFilter, FaFire, FaHammer, FaHand, FaHandshake, FaHeart,
  FaHelmetSafety, FaHourglassHalf, FaHouse, FaImage, FaInbox, FaKitchenSet, FaLanguage, FaLaptop,
  FaLayerGroup, FaLocationDot, FaLock, FaMagnifyingGlass, FaMobileScreen, FaMoneyBillWave,
  FaMoon, FaPaintbrush, FaPaperPlane, FaPen, FaPersonDigging, FaPhone, FaPlus,
  FaRightFromBracket, FaRightToBracket, FaRotateRight, FaScrewdriverWrench, FaSeedling,
  FaShieldHalved, FaSnowflake, FaSprayCan, FaStar, FaSun, FaTableCellsLarge, FaTag,
  FaTrashCan, FaTree, FaTriangleExclamation, FaTrophy, FaTrowelBricks, FaUser, FaUserCheck,
  FaUserPlus, FaUserShield, FaUserTie, FaUsers, FaVideo, FaVolumeHigh, FaCircleStop, FaMinus, FaPlugCircleXmark, FaLocationCrosshairs, FaWheatAwn, FaWrench, FaXmark,
} from 'react-icons/fa6'

// There is always a word beside an icon, so screen readers skip the picture.
const icon = (Picture) => {
  const Icon = (props) => createElement(Picture, { 'aria-hidden': true, focusable: false, ...props })
  Icon.displayName = 'Icon'
  return Icon
}

// Going somewhere
export const HomeIcon = icon(FaHouse)
export const SearchIcon = icon(FaMagnifyingGlass)
export const MessageIcon = icon(FaCommentDots)
export const ProfileIcon = icon(FaUser)
export const DashboardIcon = icon(FaTableCellsLarge)
export const SignInIcon = icon(FaRightToBracket)
export const SignOutIcon = icon(FaRightFromBracket)
export const BackIcon = icon(FaArrowLeft)
export const NextIcon = icon(FaArrowRight)
export const OpenIcon = icon(FaChevronRight)
export const ExpandIcon = icon(FaChevronDown)
export const ScrollDownIcon = icon(FaArrowDown)

// Doing something
export const AddIcon = icon(FaPlus)
export const CloseIcon = icon(FaXmark)
export const EditIcon = icon(FaPen)
export const DeleteIcon = icon(FaTrashCan)
export const ViewIcon = icon(FaEye)
export const HideIcon = icon(FaEyeSlash)
export const SendIcon = icon(FaPaperPlane)
export const UploadIcon = icon(FaCloudArrowUp)
export const CameraIcon = icon(FaCamera)
export const FilterIcon = icon(FaFilter)
export const StartIcon = icon(FaCirclePlay)
export const PauseIcon = icon(FaCirclePause)
export const ReopenIcon = icon(FaRotateRight)
export const LessIcon = icon(FaMinus)
export const ListenIcon = icon(FaVolumeHigh)
export const StopIcon = icon(FaCircleStop)
export const FindMeIcon = icon(FaLocationCrosshairs)
export const DayIcon = icon(FaSun)
export const NightIcon = icon(FaMoon)
export const LanguageIcon = icon(FaLanguage)

// How something stands
export const CheckIcon = icon(FaCheck)
export const SentIcon = CheckIcon
export const SeenIcon = icon(FaCheckDouble)
export const NoInternetIcon = icon(FaPlugCircleXmark)
export const DoneIcon = icon(FaCircleCheck)
export const RefusedIcon = icon(FaCircleXmark)
export const CancelledIcon = icon(FaBan)
export const WaitingIcon = icon(FaHourglassHalf)
export const FinishedIcon = icon(FaTrophy)
export const ErrorIcon = icon(FaCircleExclamation)
export const WarningIcon = icon(FaTriangleExclamation)
export const LoadingIcon = icon(FaCircleNotch)
export const EmptyIcon = icon(FaInbox)

// People and things
export const WorkerIcon = icon(FaHelmetSafety)
export const HirerIcon = icon(FaUserTie)
export const PeopleIcon = icon(FaUsers)
export const ActivePersonIcon = icon(FaUserCheck)
export const NewPersonIcon = icon(FaUserPlus)
export const JobIcon = icon(FaBriefcase)
export const ApplicationIcon = icon(FaClipboardList)
export const CategoryIcon = icon(FaLayerGroup)
export const SkillsIcon = icon(FaScrewdriverWrench)
export const DescriptionIcon = icon(FaAlignLeft)
export const LocationIcon = icon(FaLocationDot)
export const CityIcon = icon(FaCity)
export const CalendarIcon = icon(FaCalendarDays)
export const TimeIcon = icon(FaClock)
export const MoneyIcon = icon(FaMoneyBillWave)
export const OnlinePaymentIcon = icon(FaMobileScreen)
export const FreeIcon = icon(FaTag)
export const NotificationIcon = icon(FaBell)
export const ContactIcon = icon(FaHand)
export const AgreementIcon = icon(FaHandshake)
export const SafeIcon = icon(FaShieldHalved)
export const LockIcon = icon(FaLock)
export const EmailIcon = icon(FaEnvelope)
export const PhoneIcon = icon(FaPhone)
export const PhotoIcon = icon(FaImage)
export const StarIcon = icon(FaStar)
export const HeartIcon = icon(FaHeart)

// Kinds of work. The keys are the category values in backend/constants/categories.js.
const CATEGORY_ICONS = {
  Mason: icon(FaTrowelBricks),
  Helper: WorkerIcon,
  Plumber: icon(FaFaucetDrip),
  Electrician: icon(FaBolt),
  Painter: icon(FaPaintbrush),
  Carpenter: icon(FaHammer),
  Welder: icon(FaFire),
  'Field Worker': icon(FaSeedling),
  Irrigation: icon(FaDroplet),
  Harvester: icon(FaWheatAwn),
  'Livestock Handler': icon(FaCow),
  'Pesticide Sprayer': icon(FaSprayCan),
  Maid: icon(FaBroom),
  Cook: icon(FaKitchenSet),
  Nanny: icon(FaBaby),
  Driver: icon(FaCar),
  'Security Guard': icon(FaUserShield),
  Gardener: icon(FaTree),
  Mechanic: icon(FaWrench),
  'AC Repair': icon(FaSnowflake),
  'IT Support': icon(FaLaptop),
  'Appliance Repair': icon(FaBlender),
  'CCTV Installer': icon(FaVideo),
  'General Labour': icon(FaPersonDigging),
  Loader: icon(FaDolly),
  Other: JobIcon,
}

/** The picture for a kind of work. Unknown ones get the briefcase. */
export const categoryIcon = (category) => CATEGORY_ICONS[category] || JobIcon
