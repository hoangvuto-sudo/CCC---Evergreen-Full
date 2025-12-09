// eslint-disable-next-line no-unused-expressions
({
  doRender: function (component, event, helper) {
    var contactId = helper.getContactIdFromContext(component);
    
    if (contactId) {
      component.set("v.contactId", contactId);
    }
  }
});
