import { defineStore } from 'pinia'
import { getCurrentInstance } from 'vue'

export const globalStore = defineStore('crm-global', () => {
  const app = getCurrentInstance()
  const { $dialog, $socket } = app.appContext.config.globalProperties

  let callMethod = () => {}

  function setMakeCall(value) {
    callMethod = value
  }

  /** Call `number`; `medium` (Twilio or Exotel) skips the choice of medium. */
  function makeCall(number, medium = null) {
    callMethod(number, medium)
  }

  // A record with a second number (a lead's Mobile No. and Phone): ask which one to dial.
  function makeCallFor(doc) {
    const digits = (n) => String(n || '').replace(/\D/g, '').slice(-10)
    const mobile = doc?.mobile_no
    const other = doc?.phone
    if (!mobile || !other || digits(mobile) === digits(other)) {
      return callMethod(mobile || other)
    }
    $dialog({
      title: __('Which number?'),
      message: __('This record has two numbers. Choose the one to call.'),
      actions: [
        {
          label: `${__('Alternate')}: ${other}`,
          onClick: ({ close }) => {
            close()
            callMethod(other)
          },
        },
        {
          label: `${__('Mobile')}: ${mobile}`,
          variant: 'solid',
          onClick: ({ close }) => {
            close()
            callMethod(mobile)
          },
        },
      ],
    })
  }

  return {
    $dialog,
    $socket,
    makeCall,
    makeCallFor,
    setMakeCall,
  }
})
