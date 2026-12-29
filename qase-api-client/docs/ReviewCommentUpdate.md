# ReviewCommentUpdate

At least one of `content` and `attachments` is required.

## Properties

Name | Type | Description | Notes
------------ | ------------- | ------------- | -------------
**content** | **string** | Comment text in Markdown. Omit to leave the content unchanged. | [optional] [default to undefined]
**attachments** | **Array&lt;string&gt;** | Hashes of files uploaded earlier to the same project with the attachment API (see &#x60;POST /attachment/{code}&#x60;). When provided, replaces the current attachment list; an empty array removes all attachments. Omit to leave attachments unchanged. | [optional] [default to undefined]

## Example

```typescript
import { ReviewCommentUpdate } from 'qase-api-client';

const instance: ReviewCommentUpdate = {
    content,
    attachments,
};
```

[[Back to Model list]](../README.md#documentation-for-models) [[Back to API list]](../README.md#documentation-for-api-endpoints) [[Back to README]](../README.md)
