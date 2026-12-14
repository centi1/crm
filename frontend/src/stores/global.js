import { defineStore } from 'pinia'
import { getCurrentInstance } from 'vue'

export const globalStore = defineStore('crm-global', () => {
  const app = getCurrentInstance()
  const { $dialog, $socket } = app.appContext.config.globalProperties

  let callMethod = () => {}

  function setMakeCall(value) {
    callMethod = value
  }

  /**
   * Call `number`; `medium` (Twilio or Exotel) skips the choice of medium.
   * `reference` ({ reference_doctype, reference_name }): the lead or deal the
   * call is filed on (Asterisk), whatever page it was started from.
   */
  function makeCall(number, medium = null, reference = null) {
    callMethod(number, medium, reference)
  }

  // A record with a second number (a lead's Mobile No. and Phone): ask which one to dial.
  // The call is filed on the record (`doctype`, else the doc's own), not looked up by number:
  // several enquiries can share one mobile number.
  function makeCallFor(doc, doctype = doc?.doctype) {
    const digits = (n) => String(n || '').replace(/\D/g, '').slice(-10)
    const mobile = doc?.mobile_no
    const other = doc?.phone
    const reference =
      doctype && doc?.name
        ? { reference_doctype: doctype, reference_name: doc.name }
        : null
    const dial = (number) => callMethod(number, null, reference)
    if (!mobile || !other || digits(mobile) === digits(other)) {
      return dial(mobile || other)
    }
    $dialog({
      title: __('Which number?'),
      message: __('This record has two numbers. Choose the one to call.'),
      actions: [
        {
          label: `${__('Alternate')}: ${other}`,
          onClick: ({ close }) => {
            close()
            dial(other)
          },
        },
        {
          label: `${__('Mobile')}: ${mobile}`,
          variant: 'solid',
          onClick: ({ close }) => {
            close()
            dial(mobile)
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
