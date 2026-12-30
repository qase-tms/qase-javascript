# ReviewCommentCreate


## Properties

Name | Type | Description | Notes
------------ | ------------- | ------------- | -------------
**content** | **string** | Comment text in Markdown. | [default to undefined]
**attachments** | **Array&lt;string&gt;** | Hashes of files uploaded earlier to the same project with the attachment API (see &#x60;POST /attachment/{code}&#x60;). | [optional] [default to undefined]

## Example

```typescript
import { ReviewCommentCreate } from 'qase-api-client';

const instance: ReviewCommentCreate = {
    content,
    attachments,
};
```

[[Back to Model list]](../README.md#documentation-for-models) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to README]](../README.md)
