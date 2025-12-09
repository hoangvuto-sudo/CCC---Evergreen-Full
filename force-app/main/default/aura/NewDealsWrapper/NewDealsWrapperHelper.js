// eslint-disable-next-line no-unused-expressions
({
  getContactIdFromContext: function (component) {
    var pageRef = component.get("v.pageReference");
    var contactId = null;

    // Method 1: Try pageReference.state first
    if (pageRef && pageRef.state) {
      contactId =
        pageRef.state.recordId ||
        pageRef.state.c__contactId ||
        pageRef.state.c__recordId ||
        pageRef.state.contactId;

      if (contactId && contactId.startsWith("003")) {
        return contactId;
      }
    }

    // Method 2: Try inContextOfRef parameter
    contactId = this.extractFromInContextOfRef();
    if (contactId && contactId.startsWith("003")) {
      return contactId;
    }

    return null;
  },

  extractFromInContextOfRef: function () {
    var urlParams, inContextOfRef, decodedContext, contextObj, base64String;

    try {
      urlParams = new URLSearchParams(window.location.search);
      inContextOfRef = urlParams.get("inContextOfRef");

      if (inContextOfRef) {
        // Handle version prefix (e.g., "1.base64string")
        base64String = inContextOfRef;
        if (inContextOfRef.indexOf(".") > 0) {
          base64String = inContextOfRef.substring(
            inContextOfRef.indexOf(".") + 1
          );
        }

        decodedContext = atob(base64String);
        contextObj = JSON.parse(decodedContext);

        // Look for Contact ID in the decoded context
        if (contextObj.attributes && contextObj.attributes.recordId) {
          return contextObj.attributes.recordId;
        }
        if (contextObj.state && contextObj.state.force__recordId) {
          return contextObj.state.force__recordId;
        }
        return null;
      }
    // eslint-disable-next-line no-unused-vars
    } catch (e) {
      return null;
    }
    
    return null;
  }
});
